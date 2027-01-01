import { transform } from 'sucrase';
import { getExtension, getMimeType, isTextExtension } from '../security/SecurityLayer';
import { detectBestEntryPointFromPaths, StorageEngine } from '../storage/StorageEngine';

export interface BuiltRuntimeResult {
  html: string;
  entryPath: string;
  availableEntries: string[];
  warnings: string[];
  cleanup: () => void;
}

const BINARY_ASSET_EXTS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'bmp',
  'ico',
  'svg',
  'woff',
  'woff2',
  'ttf',
  'mp3',
  'wav',
  'm4a',
  'ogg',
  'mp4',
  'webm'
]);

function resolveRelativePath(baseFile: string, ref: string, fileSet?: Set<string>): string | null {
  if (!ref || /^(https?:|data:|blob:|mailto:|tel:|\/\/|#)/i.test(ref)) return null;
  try {
    const cleanRef = ref.replace(/%PUBLIC_URL%\//g, '/').split('?')[0].split('#')[0];
    const url = new URL(cleanRef, 'http://ws.local/' + baseFile);
    const direct = decodeURIComponent(url.pathname.slice(1));
    if (!fileSet || fileSet.has(direct)) return direct;

    // Handle GitHub Pages subpath prefixes like /repo-name/assets/app.js
    if (cleanRef.startsWith('/')) {
      const parts = direct.split('/');
      if (parts.length > 1) {
        const stripped = parts.slice(1).join('/');
        if (fileSet.has(stripped)) return stripped;
      }
      // Also support public/ fallback when index.html references /icons/... or /assets/...
      if (fileSet.has(`public/${direct}`)) return `public/${direct}`;
    }
    return direct;
  } catch {
    return null;
  }
}

function resolveModuleTarget(baseFile: string, ref: string, fileSet: Set<string>): string | null {
  let normalizedRef = ref;
  let effectiveBase = baseFile;
  if (ref.startsWith('@/')) {
    normalizedRef = ref.slice(2);
    effectiveBase =
      fileSet.has(`src/${normalizedRef}`) || Array.from(fileSet).some((p) => p.startsWith(`src/${normalizedRef}`))
        ? 'src/index.ts'
        : 'index.ts';
  } else if (ref.startsWith('~/')) {
    normalizedRef = ref.slice(2);
    effectiveBase =
      fileSet.has(`src/${normalizedRef}`) || Array.from(fileSet).some((p) => p.startsWith(`src/${normalizedRef}`))
        ? 'src/index.ts'
        : 'index.ts';
  }

  const baseTarget = resolveRelativePath(effectiveBase, normalizedRef, fileSet);
  if (!baseTarget) return null;
  if (fileSet.has(baseTarget)) return baseTarget;

  const exts = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.css', '.scss', '.sass'];
  for (const ext of exts) {
    if (fileSet.has(baseTarget + ext)) return baseTarget + ext;
  }
  for (const ext of ['.ts', '.tsx', '.js', '.jsx']) {
    if (fileSet.has(`${baseTarget}/index${ext}`)) return `${baseTarget}/index${ext}`;
  }
  return null;
}

/**
 * Compiles TypeScript, TSX, or JSX code into browser-ready ESM JavaScript via Sucrase.
 */
export function transpileModuleCode(filePath: string, code: string): string {
  const ext = getExtension(filePath);
  if (!['ts', 'mts', 'cts', 'tsx', 'jsx'].includes(ext)) {
    return code;
  }
  const transforms: Array<'typescript' | 'jsx'> = [];
  if (ext === 'ts' || ext === 'mts' || ext === 'cts' || ext === 'tsx') {
    transforms.push('typescript');
  }
  if (ext === 'tsx' || ext === 'jsx') {
    transforms.push('jsx');
  }
  const out = transform(code, {
    transforms,
    jsxRuntime: 'automatic',
    production: false
  });
  return out.code;
}

function cleanSemver(raw?: string): string {
  if (!raw) return 'latest';
  const cleaned = raw.replace(/^[\^~>=<\s]+/, '').trim();
  if (!cleaned || cleaned === '*' || cleaned.startsWith('workspace:') || cleaned.startsWith('file:')) {
    return 'latest';
  }
  return cleaned;
}

function getBasePackageName(specifier: string): string {
  if (specifier.startsWith('@')) {
    const parts = specifier.split('/');
    return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : specifier;
  }
  return specifier.split('/')[0];
}

function toEsmShUrl(specifier: string, deps: Record<string, string>): string {
  const pkgName = getBasePackageName(specifier);
  const subpath = specifier.slice(pkgName.length);
  const ver = cleanSemver(deps[pkgName]);
  const reactVer = cleanSemver(deps.react);
  const hasReact = Boolean(deps.react) || pkgName === 'react' || pkgName === 'react-dom';
  const versionSuffix = ver !== 'latest' ? `@${ver}` : '';

  if (pkgName === 'react' || pkgName === 'react-dom') {
    return `https://esm.sh/${pkgName}${versionSuffix}${subpath}`;
  }
  if (hasReact && reactVer !== 'latest') {
    return `https://esm.sh/${pkgName}${versionSuffix}${subpath}?deps=react@${reactVer},react-dom@${reactVer}`;
  }
  return `https://esm.sh/${pkgName}${versionSuffix}${subpath}`;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeInlineScript(raw: string): string {
  return raw.replace(/<\/script/gi, '<\\/script');
}

function renderLightweightMarkdown(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inCode = false;
  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      inCode = !inCode;
      out.push(inCode ? '<pre><code>' : '</code></pre>');
      continue;
    }
    if (inCode) {
      out.push(escapeHtml(line) + '\n');
      continue;
    }
    const esc = escapeHtml(line);
    if (/^###\s+/.test(esc)) out.push(`<h3>${esc.replace(/^###\s+/, '')}</h3>`);
    else if (/^##\s+/.test(esc)) out.push(`<h2>${esc.replace(/^##\s+/, '')}</h2>`);
    else if (/^#\s+/.test(esc)) out.push(`<h1>${esc.replace(/^#\s+/, '')}</h1>`);
    else if (/^[-*]\s+/.test(esc)) out.push(`<li>${esc.replace(/^[-*]\s+/, '')}</li>`);
    else if (!esc.trim()) out.push('<br />');
    else {
      const inline = esc
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      out.push(`<p>${inline}</p>`);
    }
  }
  return out.join('\n');
}

const RUNTIME_HOOK = `<script>
(function(){
  try { window.global = window; } catch(_) {}
  window.process = window.process || { env: { NODE_ENV: 'development' } };

  // Safe storage polyfill inside opaque sandboxed iframes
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

  // Safe History API guard inside about:srcdoc (prevents SecurityError in SPAs)
  try {
    ['pushState', 'replaceState'].forEach(function(fn){
      var orig = window.history && window.history[fn];
      if (orig) {
        window.history[fn] = function(){
          try { return orig.apply(window.history, arguments); } catch(_) { return undefined; }
        };
      }
    });
  } catch(_) {}

  // Safe cookie guard inside opaque origin
  try { void document.cookie; } catch(_) {
    try {
      var _cookie = '';
      Object.defineProperty(document, 'cookie', {
        get: function(){ return _cookie; },
        set: function(v){ _cookie = String(v || ''); },
        configurable: true
      });
    } catch(_) {}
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
    if (e && e.error) {
      send('error', e.error.stack || e.error.message || e.message);
      return;
    }
    var msg = (e && e.message) ? e.message : 'Unknown error';
    // Ignore browser-redacted third-party CDN opaque "Script error." noise when no file/line info exists
    if (msg === 'Script error.' && (!e || (!e.lineno && !e.filename))) {
      return;
    }
    var loc = (e && e.lineno) ? ' (line ' + e.lineno + ')' : '';
    send('error', msg + loc);
  });
  window.addEventListener('unhandledrejection', function(e){
    var reason = e && e.reason;
    send('error', 'Unhandled Promise: ' + ((reason && (reason.stack || reason.message)) || reason));
  });
  window.addEventListener('message', function(e){
    if (e.data && e.data.wsEval) {
      try { send('log', (0, eval)(e.data.wsEval)); }
      catch(err) { send('error', (err && (err.stack || err.message)) || err); }
    }
  });
})();
</script>`;

export async function buildWebRuntime(projectId: string, requestedEntry?: string): Promise<BuiltRuntimeResult> {
  const allBlobs = await StorageEngine.readAllProjectFiles(projectId);
  const filePaths = Array.from(allBlobs.keys()).sort();
  const fileSet = new Set(filePaths);
  const warnings: string[] = [];

  const availableEntries = filePaths.filter((p) =>
    /\.(html?|tsx|ts|jsx|js|mjs|svg|md|markdown|json)$/i.test(p)
  );

  let entryPath = requestedEntry && fileSet.has(requestedEntry) ? requestedEntry : '';
  if (!entryPath) {
    entryPath = detectBestEntryPointFromPaths(filePaths) || '';
  }

  if (!entryPath) {
    throw new Error('No runnable file found in this project (.html, .ts, .tsx, .js, .jsx, .svg, .md, .json)');
  }

  const blobUrls: string[] = [];
  const assetUrlCache = new Map<string, string>();
  const textCache = new Map<string, string>();

  // Local modules collected in dependency order so the iframe builds same-origin blob: URLs internally!
  const moduleTokenMap = new Map<string, string>();
  const orderedModules: Array<{ token: string; code: string }> = [];
  let modSeq = 0;

  async function readText(p: string): Promise<string | null> {
    if (textCache.has(p)) return textCache.get(p)!;
    const blob = allBlobs.get(p);
    if (!blob) return null;
    const t = await blob.text();
    textCache.set(p, t);
    return t;
  }

  function getAssetBlobUrl(p: string): string | null {
    if (assetUrlCache.has(p)) return assetUrlCache.get(p)!;
    const blob = allBlobs.get(p);
    if (!blob) return null;
    const typed = new Blob([blob], { type: getMimeType(p) });
    const url = URL.createObjectURL(typed);
    blobUrls.push(url);
    assetUrlCache.set(p, url);
    return url;
  }

  // Parse package.json if present for dependency version pinning & Tailwind detection
  const pkgDeps: Record<string, string> = {};
  let usesTailwind = false;
  if (fileSet.has('package.json')) {
    try {
      const pkgText = await readText('package.json');
      if (pkgText) {
        const pkg = JSON.parse(pkgText) as {
          dependencies?: Record<string, string>;
          devDependencies?: Record<string, string>;
        };
        Object.assign(pkgDeps, pkg.devDependencies || {}, pkg.dependencies || {});
        if (pkgDeps.tailwindcss || pkgDeps['@tailwindcss/vite']) {
          usesTailwind = true;
        }
      }
    } catch {
      // ignore invalid package.json
    }
  }

  const reactVer = cleanSemver(pkgDeps.react);
  const reactIs18Or19 = reactVer !== 'latest' ? reactVer : '19';
  const importMapEntries: Record<string, string> = {
    react: `https://esm.sh/react@${reactIs18Or19}`,
    'react/': `https://esm.sh/react@${reactIs18Or19}/`,
    'react/jsx-runtime': `https://esm.sh/react@${reactIs18Or19}/jsx-runtime`,
    'react/jsx-dev-runtime': `https://esm.sh/react@${reactIs18Or19}/jsx-dev-runtime`,
    'react-dom': `https://esm.sh/react-dom@${reactIs18Or19}`,
    'react-dom/': `https://esm.sh/react-dom@${reactIs18Or19}/`,
    'react-dom/client': `https://esm.sh/react-dom@${reactIs18Or19}/client`
  };
  for (const [depName] of Object.entries(pkgDeps)) {
    if (depName === 'react' || depName === 'react-dom' || depName.startsWith('@types/')) continue;
    if (['vite', 'typescript', 'tailwindcss', '@vitejs/plugin-react', 'eslint', 'vitest'].includes(depName)) {
      continue;
    }
    importMapEntries[depName] = toEsmShUrl(depName, { ...pkgDeps, react: reactIs18Or19 });
    importMapEntries[`${depName}/`] = toEsmShUrl(depName, { ...pkgDeps, react: reactIs18Or19 }) + '/';
  }

  async function rewriteCss(cssText: string, baseFile: string, visited = new Set<string>()): Promise<string> {
    if (visited.has(baseFile)) return '';
    visited.add(baseFile);

    let out = cssText;
    if (/@import\s+["']tailwindcss["']\s*;?|@tailwind\s+(base|components|utilities)\s*;/i.test(out)) {
      usesTailwind = true;
      out = out
        .replace(/@import\s+["']tailwindcss["']\s*;?/gi, '')
        .replace(/@tailwind\s+(base|components|utilities)\s*;?/gi, '');
    }

    const importMatches = [...out.matchAll(/@import\s+(?:url\()?["']([^"']+)["']\)?\s*;?/gi)];
    for (const m of importMatches) {
      const target = resolveRelativePath(baseFile, m[1], fileSet);
      if (target && fileSet.has(target)) {
        const subCss = await readText(target);
        if (subCss !== null) {
          const inlined = await rewriteCss(subCss, target, new Set(visited));
          out = out.replace(m[0], inlined);
        }
      }
    }

    const matches = [...out.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)];
    for (const m of matches) {
      const resolved = resolveRelativePath(baseFile, m[1], fileSet);
      if (resolved && fileSet.has(resolved)) {
        const url = getAssetBlobUrl(resolved);
        if (url) {
          out = out.replace(m[0], `url("${url}")`);
        }
      }
    }
    return out;
  }

  async function rewriteEsImports(code: string, basePath: string, stack: Set<string>): Promise<string> {
    let rewritten = code.replace(
      /\bimport\.meta\.env\b/g,
      '({DEV:true,PROD:false,MODE:"development",BASE_URL:"./"})'
    );

    const importRegex = /(\b(?:import|export)\s+(?:[^'"]*?\s+from\s+)?)(["'])([^"']+)\2/g;
    const matches = [...rewritten.matchAll(importRegex)];
    for (const m of matches) {
      const spec = m[3];
      if (/^(https?:|data:|blob:)/i.test(spec)) continue;
      if (!spec.startsWith('.') && !spec.startsWith('/') && !spec.startsWith('@/') && !spec.startsWith('~/')) {
        if (!importMapEntries[spec]) {
          const pkgRoot = getBasePackageName(spec);
          if (!importMapEntries[pkgRoot]) {
            const esmUrl = toEsmShUrl(spec, { ...pkgDeps, react: reactIs18Or19 });
            rewritten = rewritten.replace(m[0], `${m[1]}${m[2]}${esmUrl}${m[2]}`);
          }
        }
        continue;
      }
      const target = resolveModuleTarget(basePath, spec, fileSet);
      if (target) {
        const depToken = await registerVirtualModule(target, new Set(stack));
        if (depToken) {
          rewritten = rewritten.replace(m[0], `${m[1]}${m[2]}${depToken}${m[2]}`);
        }
      }
    }

    const dynImportRegex = /(\bimport\s*\(\s*)(["'])([^"']+)\2(\s*\))/g;
    const dynMatches = [...rewritten.matchAll(dynImportRegex)];
    for (const m of dynMatches) {
      const spec = m[3];
      if (spec.startsWith('.') || spec.startsWith('/') || spec.startsWith('@/') || spec.startsWith('~/')) {
        const target = resolveModuleTarget(basePath, spec, fileSet);
        if (target) {
          const depToken = await registerVirtualModule(target, new Set(stack));
          if (depToken) {
            rewritten = rewritten.replace(m[0], `${m[1]}${m[2]}${depToken}${m[2]}${m[4]}`);
          }
        }
      }
    }

    return rewritten;
  }

  async function registerVirtualModule(modulePath: string, stack = new Set<string>()): Promise<string | null> {
    if (moduleTokenMap.has(modulePath)) return moduleTokenMap.get(modulePath)!;
    if (stack.has(modulePath)) return null;
    stack.add(modulePath);

    const token = `__WS_MOD_${modSeq++}__`;
    moduleTokenMap.set(modulePath, token);

    const ext = getExtension(modulePath);
    let finalJs = '';

    if (BINARY_ASSET_EXTS.has(ext)) {
      const assetUrl = getAssetBlobUrl(modulePath);
      if (!assetUrl) return null;
      finalJs = `export default ${JSON.stringify(assetUrl)};`;
    } else {
      const rawCode = await readText(modulePath);
      if (rawCode === null) return null;

      if (ext === 'css' || ext === 'scss' || ext === 'sass' || ext === 'less') {
        const css = await rewriteCss(rawCode, modulePath);
        finalJs = `const s=document.createElement('style');s.textContent=${JSON.stringify(css)};document.head.appendChild(s);export default {};`;
      } else if (ext === 'json') {
        finalJs = `export default ${rawCode.trim() || 'null'};`;
      } else {
        let code = rawCode;
        try {
          code = transpileModuleCode(modulePath, rawCode);
        } catch (err) {
          warnings.push(`${modulePath}: ${(err as Error).message}`);
        }
        finalJs = await rewriteEsImports(code, modulePath, stack);
      }
    }

    orderedModules.push({ token, code: finalJs });
    return token;
  }

  function makeModuleLauncherTag(token: string): string {
    return `<script type="module">
import(window.__WS_MOD_URLS__[${JSON.stringify(token)}]).catch(function(err){
  console.error((err && (err.stack || err.message)) || String(err));
});
</script>`;
  }

  const entryExt = getExtension(entryPath);
  let html = '';

  if (entryExt === 'html' || entryExt === 'htm') {
    html = (await readText(entryPath)) || '';
    html = html.replace(/%PUBLIC_URL%\//g, './');

    // Merge user HTML importmap into our unified importmap so there is only 1 importmap in head
    const userImportMaps = [...html.matchAll(/<script\b[^>]*type=["']importmap["'][^>]*>([\s\S]*?)<\/script>/gi)];
    for (const m of userImportMaps) {
      try {
        const parsed = JSON.parse(m[1]) as { imports?: Record<string, string> };
        if (parsed.imports) {
          Object.assign(importMapEntries, parsed.imports);
        }
      } catch {
        // ignore invalid user importmap
      }
      html = html.replace(m[0], '');
    }

    // Create React App support: public/index.html has no <script src=...>
    const hasScriptSrc = /<script\b[^>]*\ssrc=/i.test(html);
    if (!hasScriptSrc) {
      const fallbackEntry = [
        'src/main.tsx',
        'src/main.ts',
        'src/main.jsx',
        'src/main.js',
        'src/index.tsx',
        'src/index.ts',
        'src/index.jsx',
        'src/index.js'
      ].find((c) => fileSet.has(c));
      if (fallbackEntry) {
        const modToken = await registerVirtualModule(fallbackEntry);
        if (modToken) {
          const scriptTag = makeModuleLauncherTag(modToken);
          html = /<\/body>/i.test(html)
            ? html.replace(/<\/body>/i, `${scriptTag}</body>`)
            : `${html}\n${scriptTag}`;
        }
      }
    }
  } else if (entryPath === 'src/app/page.tsx' || entryPath === 'app/page.tsx' || entryPath === 'pages/index.tsx') {
    const pageToken = await registerVirtualModule(entryPath);
    if (fileSet.has('src/app/globals.css')) await registerVirtualModule('src/app/globals.css');
    else if (fileSet.has('app/globals.css')) await registerVirtualModule('app/globals.css');
    html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(entryPath)}</title>
  <style>
    html, body { margin: 0; min-height: 100%; background: #0E131B; color: #F3F6FA; font-family: -apple-system, BlinkMacSystemFont, system-ui, sans-serif; }
  </style>
</head>
<body>
  <div id="root"></div>
  <script type="module">
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    const pageUrl = ${pageToken ? `window.__WS_MOD_URLS__[${JSON.stringify(pageToken)}]` : '""'};
    if (pageUrl) {
      import(pageUrl).then(function(mod){
        const Page = mod && mod.default;
        const el = document.getElementById('root');
        if (el && Page) createRoot(el).render(React.createElement(Page));
      }).catch(function(err){
        console.error((err && (err.stack || err.message)) || String(err));
      });
    }
  </script>
</body>
</html>`;
  } else if (['ts', 'tsx', 'jsx', 'js', 'mjs'].includes(entryExt)) {
    const modToken = await registerVirtualModule(entryPath);
    html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(entryPath)}</title>
  <style>
    * { box-sizing: border-box; }
    html, body { margin: 0; min-height: 100%; background: #0E131B; color: #F3F6FA; font-family: -apple-system, BlinkMacSystemFont, system-ui, sans-serif; font-size: 13.5px; line-height: 1.6; }
    .ws-run-wrap { padding: 14px; display: flex; flex-direction: column; gap: 10px; }
    #ws-out:empty { display: none; }
    #ws-out { display: flex; flex-direction: column; gap: 6px; padding: 12px; border-radius: 14px; background: #131A25; border: 1px solid rgba(255,255,255,0.08); font-family: ui-monospace, SFMono-Regular, monospace; font-size: 12.5px; }
    .ws-log-row { padding: 6px 10px; border-radius: 8px; background: rgba(255,255,255,0.03); border-left: 3px solid #14B8A6; white-space: pre-wrap; word-break: break-word; }
    .ws-log-row.err { border-left-color: #F87171; background: rgba(248,113,113,0.12); color: #FCA5A5; }
    .ws-log-row.warn { border-left-color: #FBBF24; background: rgba(251,191,36,0.12); color: #FDE68A; }
  </style>
</head>
<body>
  <div id="root"></div>
  <div id="app"></div>
  <div class="ws-run-wrap"><div id="ws-out"></div></div>
  <script>
    (function(){
      var out = document.getElementById('ws-out');
      var origLog = console.log;
      var origError = console.error;
      var origWarn = console.warn;
      var append = function(kind, args){
        var row = document.createElement('div');
        row.className = 'ws-log-row' + (kind ? ' ' + kind : '');
        row.textContent = Array.prototype.map.call(args, function(x){
          if (typeof x === 'string') return x;
          if (x instanceof Error) return x.message;
          try { return JSON.stringify(x, null, 2); } catch(_) { return String(x); }
        }).join(' ');
        out.appendChild(row);
      };
      console.log = function(){ append('', arguments); origLog.apply(console, arguments); };
      console.error = function(){ append('err', arguments); origError.apply(console, arguments); };
      console.warn = function(){ append('warn', arguments); origWarn.apply(console, arguments); };
    })();
  </script>
  ${modToken ? makeModuleLauncherTag(modToken) : ''}
</body>
</html>`;
  } else if (entryExt === 'svg') {
    const svg = (await readText(entryPath)) || '';
    html = `<!doctype html><html><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0E131B;padding:16px;box-sizing:border-box;">${svg}</body></html>`;
  } else if (entryExt === 'md' || entryExt === 'markdown') {
    const md = (await readText(entryPath)) || '';
    html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;padding:18px;background:#0E131B;color:#F3F6FA;font-family:-apple-system,system-ui,sans-serif;line-height:1.7}h1,h2,h3{color:#38BDF8;margin-top:1.1em}pre{background:#131A25;border:1px solid rgba(255,255,255,0.08);padding:12px;border-radius:12px;overflow:auto}code{font-family:ui-monospace,monospace;color:#14B8A6}p,li{color:#CBD5E1}</style></head><body>${renderLightweightMarkdown(md)}</body></html>`;
  } else if (entryExt === 'json') {
    const raw = (await readText(entryPath)) || '';
    let pretty = raw;
    try {
      pretty = JSON.stringify(JSON.parse(raw), null, 2);
    } catch {
      // keep raw
    }
    html = `<!doctype html><html><body style="margin:0;padding:14px;background:#0E131B;color:#A7F3D0;font-family:ui-monospace,monospace;font-size:12.5px;"><pre style="margin:0;padding:14px;border-radius:14px;background:#131A25;border:1px solid rgba(255,255,255,0.08);overflow:auto;">${escapeHtml(pretty)}</pre></body></html>`;
  }

  // Build in-memory virtual fetch map for text/JSON/CSV assets (no cross-origin blob fetch issues)
  const virtualTextMap: Record<string, { body: string; mime: string }> = {};
  const virtualBinaryMap: Record<string, string> = {};
  for (const p of filePaths) {
    if (p === entryPath) continue;
    if (/\.(json|csv|tsv|txt|md|xml|yaml|yml)$/i.test(p)) {
      const text = await readText(p);
      if (text !== null) virtualTextMap[p] = { body: text, mime: getMimeType(p) };
    } else if (!isTextExtension(p)) {
      const url = getAssetBlobUrl(p);
      if (url) virtualBinaryMap[p] = url;
    }
  }

  const fetchShim = `<script>
(function(){
  var textMap = ${escapeInlineScript(JSON.stringify(virtualTextMap))};
  var binMap = ${escapeInlineScript(JSON.stringify(virtualBinaryMap))};
  var origFetch = window.fetch;
  if (origFetch) {
    window.fetch = function(input, init) {
      try {
        var u = typeof input === 'string' ? input : (input && input.url) || '';
        if (u && !/^(https?:|data:|blob:|\\/\\/)/i.test(u)) {
          var clean = u.replace(/^\\.?\\//, '').split('?')[0].split('#')[0];
          if (textMap[clean]) {
            return Promise.resolve(new Response(textMap[clean].body, {
              status: 200,
              headers: { 'Content-Type': textMap[clean].mime }
            }));
          }
          if (binMap[clean]) return origFetch.call(window, binMap[clean], init);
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
    const target = resolveRelativePath(entryPath, hrefMatch[1], fileSet);
    if (target && fileSet.has(target)) {
      const css = await readText(target);
      if (css !== null) {
        const rewrittenCss = await rewriteCss(css, target);
        html = html.replace(tag, `<style>${rewrittenCss}</style>`);
      }
    }
  }

  // Replace <script src="..."> (classic and module, including .ts/.tsx/.jsx)
  const scriptMatches = [...html.matchAll(/<script\b([^>]*?)\ssrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi)];
  for (const m of scriptMatches) {
    const [fullTag, before, src, after] = m;
    const target = resolveModuleTarget(entryPath, src, fileSet);
    if (!target) continue;
    const ext = getExtension(target);
    const isModule =
      /type=["']module["']/i.test(before + ' ' + after) || ['ts', 'tsx', 'jsx', 'mjs'].includes(ext);
    if (isModule) {
      const modToken = await registerVirtualModule(target);
      if (modToken) {
        html = html.replace(fullTag, makeModuleLauncherTag(modToken));
      }
    } else {
      const js = await readText(target);
      if (js !== null) {
        html = html.replace(fullTag, `<script${before}${after}>${escapeInlineScript(js)}</script>`);
      }
    }
  }

  // Replace asset src/poster on non-script/link tags
  const attrMatches = [...html.matchAll(/\b(src|poster)=["']([^"']+)["']/gi)];
  for (const m of attrMatches) {
    const [full, attr, ref] = m;
    if (/^(https?:|data:|blob:)/i.test(ref)) continue;
    const target = resolveRelativePath(entryPath, ref, fileSet);
    if (target && fileSet.has(target)) {
      const url = getAssetBlobUrl(target);
      if (url) html = html.replace(full, `${attr}="${url}"`);
    }
  }

  if (/serviceWorker\.register/i.test(html)) {
    warnings.push('Service Workers are skipped inside isolated runtime.');
  }

  // Build in-iframe same-origin blob: URLs synchronously in dependency order
  const moduleRegistryScript = `<script>
(function(){
  var mods = ${escapeInlineScript(JSON.stringify(orderedModules))};
  var urls = Object.create(null);
  for (var i = 0; i < mods.length; i++) {
    var code = mods[i].code;
    for (var tok in urls) {
      if (code.indexOf(tok) !== -1) {
        code = code.split(tok).join(urls[tok]);
      }
    }
    urls[mods[i].token] = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  }
  window.__WS_MOD_URLS__ = urls;
})();
</script>`;

  const importMapTag = `<script type="importmap">${escapeInlineScript(JSON.stringify({ imports: importMapEntries }))}</script>`;
  const tailwindTag = usesTailwind ? `<script src="https://cdn.tailwindcss.com"></script>` : '';
  const headInject = importMapTag + RUNTIME_HOOK + fetchShim + moduleRegistryScript + tailwindTag;

  if (/<head\b[^>]*>/i.test(html)) {
    html = html.replace(/<head\b[^>]*>/i, (m) => m + headInject);
  } else {
    html = headInject + html;
  }

  return {
    html,
    entryPath,
    availableEntries,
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
