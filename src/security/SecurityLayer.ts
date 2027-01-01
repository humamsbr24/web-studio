import type { FileClassification } from '../types/studio';

export const ARCHIVE_LIMITS = {
  maxZipBytes: 120 * 1024 * 1024, // 120 MB in browser
  maxUncompressedBytes: 300 * 1024 * 1024, // 300 MB total
  maxSingleFileBytes: 60 * 1024 * 1024, // 60 MB single file
  maxFileCount: 6000,
  maxCompressionRatio: 500 // Zip bomb guard (high enough for large JSON/CSS/lockfiles)
};

const MIME_MAP: Record<string, string> = {
  html: 'text/html',
  htm: 'text/html',
  css: 'text/css',
  scss: 'text/x-scss',
  sass: 'text/x-sass',
  less: 'text/x-less',
  js: 'text/javascript',
  mjs: 'text/javascript',
  cjs: 'text/javascript',
  jsx: 'text/jsx',
  ts: 'text/typescript',
  mts: 'text/typescript',
  cts: 'text/typescript',
  tsx: 'text/tsx',
  json: 'application/json',
  jsonc: 'application/json',
  json5: 'application/json',
  xml: 'application/xml',
  svg: 'image/svg+xml',
  py: 'text/x-python',
  pyw: 'text/x-python',
  php: 'application/x-httpd-php',
  phtml: 'application/x-httpd-php',
  c: 'text/x-c',
  h: 'text/x-c',
  cpp: 'text/x-c++src',
  cc: 'text/x-c++src',
  cxx: 'text/x-c++src',
  hpp: 'text/x-c++hdr',
  hh: 'text/x-c++hdr',
  java: 'text/x-java-source',
  kt: 'text/x-kotlin',
  kts: 'text/x-kotlin',
  swift: 'text/x-swift',
  dart: 'text/x-dart',
  cs: 'text/x-csharp',
  rs: 'text/rust',
  go: 'text/x-go',
  rb: 'text/x-ruby',
  sh: 'application/x-sh',
  bash: 'application/x-sh',
  zsh: 'application/x-sh',
  sql: 'application/sql',
  yaml: 'text/yaml',
  yml: 'text/yaml',
  toml: 'application/toml',
  vue: 'text/plain',
  svelte: 'text/plain',
  astro: 'text/plain',
  md: 'text/markdown',
  mdx: 'text/markdown',
  markdown: 'text/markdown',
  mdown: 'text/markdown',
  mkd: 'text/markdown',
  csv: 'text/csv',
  tsv: 'text/tab-separated-values',
  txt: 'text/plain',
  log: 'text/plain',
  ini: 'text/plain',
  conf: 'text/plain',
  cfg: 'text/plain',
  env: 'text/plain',
  map: 'application/json',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
  woff2: 'font/woff2',
  woff: 'font/woff',
  ttf: 'font/ttf',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  mp4: 'video/mp4',
  webm: 'video/webm',
  pdf: 'application/pdf',
  zip: 'application/zip',
  wasm: 'application/wasm'
};

const TEXT_EXTENSIONS = new Set([
  'html',
  'htm',
  'css',
  'scss',
  'sass',
  'less',
  'js',
  'mjs',
  'cjs',
  'jsx',
  'ts',
  'mts',
  'cts',
  'tsx',
  'json',
  'jsonc',
  'json5',
  'txt',
  'md',
  'mdx',
  'markdown',
  'mdown',
  'mkd',
  'svg',
  'xml',
  'csv',
  'tsv',
  'sql',
  'py',
  'pyw',
  'php',
  'phtml',
  'c',
  'h',
  'cpp',
  'cc',
  'cxx',
  'hpp',
  'hh',
  'java',
  'kt',
  'kts',
  'swift',
  'dart',
  'cs',
  'rs',
  'go',
  'rb',
  'lua',
  'pl',
  'r',
  'sh',
  'bash',
  'zsh',
  'ps1',
  'bat',
  'cmd',
  'yaml',
  'yml',
  'toml',
  'ini',
  'conf',
  'cfg',
  'env',
  'map',
  'log',
  'vue',
  'svelte',
  'astro',
  'pug',
  'ejs',
  'hbs',
  'twig',
  'prisma',
  'graphql',
  'gql',
  'proto',
  'sol',
  'glsl',
  'vert',
  'frag',
  'gitignore',
  'gitattributes',
  'npmrc',
  'nvmrc',
  'editorconfig',
  'dockerignore',
  'eslintrc',
  'prettierrc',
  'browserslistrc',
  'lock'
]);

const EXTENSIONLESS_TEXT = new Set([
  'dockerfile',
  'makefile',
  'license',
  'readme',
  'procfile',
  'cname',
  '.gitignore',
  '.gitattributes',
  '.env',
  '.npmrc',
  '.nvmrc',
  '.editorconfig',
  '.eslintrc',
  '.prettierrc',
  '.dockerignore',
  '.browserslistrc'
]);

const LANGUAGE_LABELS: Record<string, string> = {
  html: 'HTML',
  htm: 'HTML',
  css: 'CSS',
  scss: 'SCSS',
  sass: 'SASS',
  less: 'LESS',
  js: 'JS',
  mjs: 'JS',
  cjs: 'JS',
  jsx: 'JSX',
  ts: 'TS',
  mts: 'TS',
  cts: 'TS',
  tsx: 'TSX',
  json: 'JSON',
  jsonc: 'JSONC',
  py: 'Python',
  pyw: 'Python',
  php: 'PHP',
  phtml: 'PHP',
  c: 'C',
  h: 'C/H',
  cpp: 'C++',
  cc: 'C++',
  cxx: 'C++',
  hpp: 'C++',
  java: 'Java',
  kt: 'Kotlin',
  swift: 'Swift',
  dart: 'Dart',
  cs: 'C#',
  rs: 'Rust',
  go: 'Go',
  rb: 'Ruby',
  sh: 'Shell',
  bash: 'Bash',
  zsh: 'Zsh',
  sql: 'SQL',
  yaml: 'YAML',
  yml: 'YAML',
  toml: 'TOML',
  xml: 'XML',
  svg: 'SVG',
  md: 'Markdown',
  mdx: 'MDX',
  markdown: 'Markdown',
  vue: 'Vue',
  svelte: 'Svelte',
  astro: 'Astro',
  txt: 'Text'
};

export function getExtension(path: string): string {
  const clean = path.split('?')[0].split('#')[0];
  const base = clean.split('/').pop() || '';
  const idx = base.lastIndexOf('.');
  return idx > 0 ? base.slice(idx + 1).toLowerCase() : '';
}

export function getMimeType(path: string): string {
  return MIME_MAP[getExtension(path)] || 'application/octet-stream';
}

export function getLanguageLabel(path: string): string {
  const ext = getExtension(path);
  if (ext && LANGUAGE_LABELS[ext]) return LANGUAGE_LABELS[ext];
  const base = (path.split('/').pop() || '').toLowerCase();
  if (base === 'dockerfile') return 'Docker';
  if (base === 'makefile') return 'Make';
  return ext ? ext.toUpperCase() : 'TEXT';
}

export function isTextExtension(path: string): boolean {
  const clean = path.split('?')[0].split('#')[0];
  const base = (clean.split('/').pop() || '').toLowerCase();
  if (EXTENSIONLESS_TEXT.has(base)) return true;
  const ext = getExtension(clean);
  if (TEXT_EXTENSIONS.has(ext)) return true;
  return base.startsWith('.env');
}

export async function isLikelyTextBlob(blob: Blob): Promise<boolean> {
  if (blob.size === 0) return true;
  if (blob.size > 5 * 1024 * 1024) return false;
  const slice = blob.slice(0, Math.min(4096, blob.size));
  const bytes = new Uint8Array(await slice.arrayBuffer());
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] === 0) return false;
  }
  return true;
}

export function sanitizeRelativePath(rawPath: string): string {
  const normalized = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized || normalized.includes('\0')) {
    throw new Error(`Unsafe path: ${rawPath}`);
  }
  if (/^[a-zA-Z]:/.test(normalized)) {
    throw new Error(`Drive path not allowed: ${rawPath}`);
  }
  const segments = normalized.split('/').filter(Boolean);
  for (const seg of segments) {
    if (seg === '.' || seg === '..') {
      throw new Error(`Path traversal detected: ${rawPath}`);
    }
    if (seg === '__proto__' || seg === 'constructor' || seg === 'prototype') {
      throw new Error(`Reserved segment not allowed: ${rawPath}`);
    }
  }
  return segments.join('/');
}

export function safeFileName(name: string): string {
  return (name || 'file').replace(/[\\/:*?"<>|\0]/g, '-').trim() || 'file';
}

export function checkZipBombRatio(compressedSize: number, uncompressedSize: number): void {
  if (uncompressedSize > ARCHIVE_LIMITS.maxSingleFileBytes) {
    throw new Error('File exceeds maximum allowed single-file limit');
  }
  if (compressedSize > 0 && uncompressedSize / compressedSize > ARCHIVE_LIMITS.maxCompressionRatio) {
    throw new Error('Suspicious compression ratio detected (possible Zip Bomb)');
  }
}

export function classifyFile(fileName: string): {
  classification: FileClassification;
  category: string;
} {
  const ext = getExtension(fileName);
  if (['html', 'htm', 'svg', 'js', 'mjs', 'jsx', 'ts', 'tsx'].includes(ext)) {
    return { classification: 'runnable', category: 'web' };
  }
  if (isTextExtension(fileName)) {
    return { classification: 'code', category: 'code' };
  }
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'mp3', 'wav', 'mp4', 'webm'].includes(ext)) {
    return { classification: 'previewable', category: 'media' };
  }
  if (['zip'].includes(ext)) {
    return { classification: 'extractable', category: 'archive' };
  }
  return { classification: 'binary', category: 'binary' };
}

export const RUNTIME_IFRAME_SANDBOX =
  'allow-scripts allow-modals allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads';
