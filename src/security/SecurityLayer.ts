import type { FileClassification } from '../types/studio';

export const ARCHIVE_LIMITS = {
  maxZipBytes: 120 * 1024 * 1024, // 120 MB in browser
  maxUncompressedBytes: 300 * 1024 * 1024, // 300 MB total
  maxSingleFileBytes: 60 * 1024 * 1024, // 60 MB single file
  maxFileCount: 5000,
  maxCompressionRatio: 100 // Zip bomb guard
};

const MIME_MAP: Record<string, string> = {
  html: 'text/html',
  htm: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  mjs: 'text/javascript',
  cjs: 'text/javascript',
  ts: 'text/typescript',
  tsx: 'text/typescript',
  jsx: 'text/javascript',
  json: 'application/json',
  xml: 'application/xml',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  tiff: 'image/tiff',
  tif: 'image/tiff',
  ico: 'image/x-icon',
  woff2: 'font/woff2',
  woff: 'font/woff',
  ttf: 'font/ttf',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  flac: 'audio/flac',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  pdf: 'application/pdf',
  zip: 'application/zip',
  '7z': 'application/x-7z-compressed',
  tar: 'application/x-tar',
  gz: 'application/gzip',
  rar: 'application/vnd.rar',
  wasm: 'application/wasm',
  txt: 'text/plain',
  md: 'text/markdown',
  markdown: 'text/markdown',
  csv: 'text/csv',
  tsv: 'text/tab-separated-values',
  sql: 'application/sql',
  prg: 'text/plain',
  sqlite: 'application/vnd.sqlite3',
  db: 'application/octet-stream',
  dbf: 'application/x-dbf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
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

export function isTextExtension(path: string): boolean {
  return /\.(html?|css|js|mjs|cjs|ts|tsx|jsx|json|txt|md|markdown|mdown|mkd|svg|xml|csv|tsv|sql|prg|map|ya?ml|ini|env|gitignore|npmrc|rtf)$/i.test(
    path
  );
}

/**
 * Validates and normalizes a virtual or archive path to prevent Zip Slip,
 * directory traversal, null-byte injection, and prototype pollution.
 */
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
  if (['html', 'htm', 'svg'].includes(ext)) {
    return { classification: 'runnable', category: 'web' };
  }
  if (['md', 'markdown', 'txt', 'json', 'xml', 'csv', 'tsv', 'pdf', 'docx', 'xlsx', 'pptx', 'rtf'].includes(ext)) {
    return { classification: 'previewable', category: 'document' };
  }
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'mp4', 'mov', 'webm', 'mkv'].includes(ext)) {
    return { classification: 'previewable', category: 'media' };
  }
  if (['sqlite', 'sqlite3', 'db', 'duckdb', 'parquet', 'dbf', 'dbc', 'sql', 'prg', 'pjx', 'scx'].includes(ext)) {
    return { classification: 'analyzable', category: 'database' };
  }
  if (['zip', 'tar', 'gz', 'tgz', '7z'].includes(ext)) {
    return { classification: 'extractable', category: 'archive' };
  }
  if (['apk', 'xapk', 'aab', 'ipa', 'jar', 'wasm'].includes(ext)) {
    return { classification: 'analyzable', category: 'package' };
  }
  if (['exe', 'msi', 'dmg', 'app', 'fxp'].includes(ext)) {
    return { classification: 'external_app', category: 'binary' };
  }
  return { classification: 'unsupported', category: 'unknown' };
}

export const RUNTIME_IFRAME_SANDBOX =
  'allow-scripts allow-modals allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads';
