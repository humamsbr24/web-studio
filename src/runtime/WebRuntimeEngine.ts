import { getMimeType, isTextExtension } from '../security/SecurityLayer';
import { StorageEngine } from '../storage/StorageEngine';

export interface BuiltRuntimeResult {
  html: string;
  entryPath: string;
  warnings: string[];
  cleanup: () => void;
}

function resolveRelativePath(baseFile: string, ref: string): string | null {
  if (!ref || /^(https?:|data:|blob:|mailto:|tel:|\/\/|#)/i.test(ref)) return null;
  try {
    const cleanRef = ref.split('?')[0].split('#')[0];
    const url = new URL(cleanRef, 'http://ws.local/' + baseFile);
    return decodeURIComponent(url.pathname.slice(1));
  } catch {
    return null;
  }
}

const RUNTIME_HOOK = `<script>
(function(){
  try { void window.localStorage; } catch(_) {
    var mk = function(){ var d = Object.create(null); return {
      getItem: function(k){ return k in d ? d[k] : null; },
      setItem: function(k,v){ d[String(k)] = String(v); },
      removeItem: function(k){ delete d[String(k)]; },
      clear: function(){ d = Object.create(null); },
      key: function(i){ return Object.keys(d)[i] || null; },
      get length(){ return Object.keys(d).length; }
    }; };
    try { Object.defineProperty(window, 'localStorage', { value: mk(), configurable: true }); } catch(_){}
    try { Object.defineProperty(window, 'sessionStorage', { value: mk(), configurable: true }); } catch(_){}
  }

  var send = function(type, msg){
    try { parent.postMessage({ wsRuntime: true, type: type, msg: String(msg) }, '*'); } catch(_){}
  };
  var fmt = function(a){
    return Array.prototype.map.call(a, function(x){
      if (typeof x === 'string') return x;
      if (x instanceof Error) return x.stack || x.message;
      try { return JSON.stringify(x); } catch(_) { return String(x); }
    }).join(' ');
  };
  ['log','info','warn','error','debug'].forEach(function(k){
    var orig = console[k];
    console[k] = function(){
      send(k, fmt(arguments));
      if (orig) orig.apply(console, arguments);
    };
  });
  window.addEventListener('error', function(e){
    send('error', e.message + ' (line ' + e.lineno + ')');
  });
  window.addEventListener('unhandledrejection', function(e){
    send('error', 'Unhandled Promise: ' + ((e.reason && e.reason.message) || e.reason));
  });
  window.addEventListener('message', function(e){
    if (e.data && e.data.wsEval) {
      try { send('log', (0, eval)(e.data.wsEval)); }
      catch(err) { send('error', err); }
    }
  });
})();
</script>`;

export async function buildWebRuntime(projectId: string, requestedEntry?: string): Promise<BuiltRuntimeResult> {
  const entries = await StorageEngine.listFiles(projectId);
  const filePaths = entries.filter((e) => !e.isDir).map((e) => e.path);
  const warnings: string[] = [];

  let entryPath = requestedEntry && filePaths.includes(requestedEntry) ? requestedEntry : '';
  if (!entryPath) {
    if (filePaths.includes('index.html')) entryPath = 'index.html';
    else if (filePaths.includes('dist/index.html')) entryPath = 'dist/index.html';
    else if (filePaths.includes('build/index.html')) entryPath = 'build/index.html';
    else entryPath = filePaths.find((p) => /\.html?$/i.test(p)) || '';
  }

  if (!entryPath) {
    throw new Error('No HTML entry file found in this project');
  }

  const blobUrls: string[] = [];
  const assetUrlCache = new Map<string, string>();
  const moduleUrlCache = new Map<string, string>();
  const textCache = new Map<string, string>();

  async function readText(p: string): Promise<string | null> {
    if (textCache.has(p)) return textCache.get(p)!;
    const t = await StorageEngine.readFileText(projectId, p);
    if (t !== null) textCache.set(p, t);
    return t;
  }

  async function getAssetBlobUrl(p: string): Promise<string | null> {
    if (assetUrlCache.has(p)) return assetUrlCache.get(p)!;
    const blob = await StorageEngine.readFileBlob(projectId, p);
    if (!blob) return null;
    const typed = new Blob([blob], { type: getMimeType(p) });
    const url = URL.createObjectURL(typed);
    blobUrls.push(url);
    assetUrlCache.set(p, url);
    return url;
  }

  async function rewriteCss(cssText: string, baseFile: string): Promise<string> {
    const matches = [...cssText.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)];
    let out = cssText;
    for (const m of matches) {
      const resolved = resolveRelativePath(baseFile, m[1]);
      if (resolved && filePaths.includes(resolved)) {
        const url = await getAssetBlobUrl(resolved);
        if (url) {
          out = out.replace(m[0], `url("${url}")`);
        }
      }
    }
    return out;
  }

  async function buildEsModuleUrl(modulePath: string, stack = new Set<string>()): Promise<string | null> {
    if (moduleUrlCache.has(modulePath)) return moduleUrlCache.get(modulePath)!;
    if (stack.has(modulePath)) return null;
    const code = await readText(modulePath);
    if (code === null) return null;
    stack.add(modulePath);

    let rewritten = code;
    // Rewrite static import/export specifiers: import ... from './x.js' or import './x.js'
    const importRegex = /(\b(?:import|export)\s+(?:[^'"]*?\s+from\s+)?)(["'])([^"']+)\2/g;
    const matches = [...code.matchAll(importRegex)];
    for (const m of matches) {
      const target = resolveRelativePath(modulePath, m[3]);
      if (target && filePaths.includes(target)) {
        const depUrl = await buildEsModuleUrl(target, new Set(stack));
        if (depUrl) {
          rewritten = rewritten.replace(m[0], `${m[1]}${m[2]}${depUrl}${m[2]}`);
        }
      }
    }

    const blobUrl = URL.createObjectURL(new Blob([rewritten], { type: 'text/javascript' }));
    blobUrls.push(blobUrl);
    moduleUrlCache.set(modulePath, blobUrl);
    return blobUrl;
  }

  let html = (await readText(entryPath)) || '';

  // Build virtual fetch map for text/JSON/assets referenced via fetch()
  const virtualFetchMap: Record<string, string> = {};
  for (const p of filePaths) {
    if (p === entryPath) continue;
    if (!isTextExtension(p) || p.endsWith('.json') || p.endsWith('.csv') || p.endsWith('.xml') || p.endsWith('.txt')) {
      const url = await getAssetBlobUrl(p);
      if (url) virtualFetchMap[p] = url;
    }
  }

  const fetchShim = `<script>
(function(){
  var map = ${JSON.stringify(virtualFetchMap)};
  var origFetch = window.fetch;
  if (origFetch) {
    window.fetch = function(input, init) {
      try {
        var u = typeof input === 'string' ? input : (input && input.url) || '';
        if (u && !/^(https?:|data:|blob:|\\/\\/)/i.test(u)) {
          var clean = u.replace(/^\\.\\//, '').split('?')[0].split('#')[0];
          if (map[clean]) return origFetch.call(window, map[clean], init);
        }
      } catch(_){}
      return origFetch.apply(window, arguments);
    };
  }
})();
</script>`;

  // Replace <link rel="stylesheet" href="...">
  const linkMatches = [...html.matchAll(/<link\b[^>]*>/gi)];
  for (const m of linkMatches) {
    const tag = m[0];
    if (!/rel=["']?stylesheet/i.test(tag)) continue;
    const hrefMatch = tag.match(/href=["']([^"']+)["']/i);
    if (!hrefMatch) continue;
    const target = resolveRelativePath(entryPath, hrefMatch[1]);
    if (target && filePaths.includes(target)) {
      const css = await readText(target);
      if (css !== null) {
        const rewrittenCss = await rewriteCss(css, target);
        html = html.replace(tag, `<style>${rewrittenCss}</style>`);
      }
    }
  }

  // Replace <script src="..."> (both classic and type="module")
  const scriptMatches = [...html.matchAll(/<script\b([^>]*?)\ssrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi)];
  for (const m of scriptMatches) {
    const [fullTag, before, src, after] = m;
    const target = resolveRelativePath(entryPath, src);
    if (!target || !filePaths.includes(target)) continue;
    const isModule = /type=["']module["']/i.test(before + ' ' + after);
    if (isModule) {
      const modUrl = await buildEsModuleUrl(target);
      if (modUrl) {
        html = html.replace(fullTag, `<script${before} src="${modUrl}"${after}></script>`);
      }
    } else {
      const js = await readText(target);
      if (js !== null) {
        html = html.replace(fullTag, `<script${before}${after}>${js.replace(/<\/script/gi, '<\\/script')}</script>`);
      }
    }
  }

  // Replace asset src/href/poster on non-script/link tags
  const attrMatches = [...html.matchAll(/\b(src|poster)=["']([^"']+)["']/gi)];
  for (const m of attrMatches) {
    const [full, attr, ref] = m;
    if (/^(https?:|data:|blob:)/i.test(ref)) continue;
    const target = resolveRelativePath(entryPath, ref);
    if (target && filePaths.includes(target)) {
      const url = await getAssetBlobUrl(target);
      if (url) html = html.replace(full, `${attr}="${url}"`);
    }
  }

  if (/serviceWorker\.register/i.test(html)) {
    warnings.push('Imported Service Workers cannot register inside isolated sandboxed preview.');
  }

  const headInject = RUNTIME_HOOK + fetchShim;
  if (/<head\b[^>]*>/i.test(html)) {
    html = html.replace(/<head\b[^>]*>/i, (m) => m + headInject);
  } else {
    html = headInject + html;
  }

  return {
    html,
    entryPath,
    warnings,
    cleanup: () => {
      blobUrls.forEach((u) => {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // ignore
        }
      });
    }
  };
}
