import { unzipSync, zipSync } from 'fflate';
import {
  ARCHIVE_LIMITS,
  checkZipBombRatio,
  isTextExtension,
  sanitizeRelativePath
} from '../security/SecurityLayer';
import { StorageEngine } from '../storage/StorageEngine';

export interface ArchiveEntryInfo {
  path: string;
  size: number;
  isDir: boolean;
}

export interface ImportedProjectBundle {
  name: string;
  files: Record<string, Uint8Array | string>;
}

/**
 * Safely unpacks a ZIP archive into a map of sanitized relative paths -> Uint8Array/string
 * with Zip Slip, Zip Bomb, and file count protections, preserving UTF-8 filenames and stripping
 * redundant single top-level wrapper folders (such as GitHub repo-main/ exports).
 */
export function safeUnzip(buffer: Uint8Array): Record<string, Uint8Array | string> {
  if (buffer.byteLength > ARCHIVE_LIMITS.maxZipBytes) {
    throw new Error(`Archive exceeds maximum size (${Math.round(ARCHIVE_LIMITS.maxZipBytes / 1024 / 1024)} MB)`);
  }

  let totalSize = 0;
  let count = 0;

  const unzipped = unzipSync(buffer, {
    filter(file) {
      if (file.name.endsWith('/')) return false;
      if (/(^|\/)(__MACOSX|node_modules|\.git)\/|(\.DS_Store|Thumbs\.db)$/i.test(file.name)) return false;
      count++;
      if (count > ARCHIVE_LIMITS.maxFileCount) {
        throw new Error(`Archive exceeds maximum file count (${ARCHIVE_LIMITS.maxFileCount})`);
      }
      checkZipBombRatio(file.size, file.originalSize);
      totalSize += file.originalSize;
      if (totalSize > ARCHIVE_LIMITS.maxUncompressedBytes) {
        throw new Error('Uncompressed archive exceeds total allowed size');
      }
      return true;
    }
  });

  const rawPaths = Object.keys(unzipped).map((p) => sanitizeRelativePath(p));
  let stripPrefix = '';
  if (rawPaths.length > 0) {
    const firstRoot = rawPaths[0].split('/')[0];
    if (firstRoot && rawPaths.every((p) => p.startsWith(firstRoot + '/'))) {
      stripPrefix = firstRoot + '/';
    }
  }

  const decoder = new TextDecoder('utf-8');
  const result: Record<string, Uint8Array | string> = {};
  for (const [rawKey, data] of Object.entries(unzipped)) {
    const clean = sanitizeRelativePath(rawKey);
    const finalPath = stripPrefix ? clean.slice(stripPrefix.length) : clean;
    if (!finalPath) continue;
    result[finalPath] = isTextExtension(finalPath) ? decoder.decode(data) : data;
  }
  return result;
}

/**
 * Unpacks a ZIP without stripping top-level project folders,
 * preserving multi-project directory boundaries.
 */
export function safeUnzipRaw(buffer: Uint8Array): Record<string, Uint8Array | string> {
  if (buffer.byteLength > ARCHIVE_LIMITS.maxZipBytes) {
    throw new Error(`Archive exceeds maximum size (${Math.round(ARCHIVE_LIMITS.maxZipBytes / 1024 / 1024)} MB)`);
  }

  let totalSize = 0;
  let count = 0;

  const unzipped = unzipSync(buffer, {
    filter(file) {
      if (file.name.endsWith('/')) return false;
      if (/(^|\/)(__MACOSX|node_modules|\.git)\/|(\.DS_Store|Thumbs\.db)$/i.test(file.name)) return false;
      count++;
      if (count > ARCHIVE_LIMITS.maxFileCount) {
        throw new Error(`Archive exceeds maximum file count (${ARCHIVE_LIMITS.maxFileCount})`);
      }
      checkZipBombRatio(file.size, file.originalSize);
      totalSize += file.originalSize;
      if (totalSize > ARCHIVE_LIMITS.maxUncompressedBytes) {
        throw new Error('Uncompressed archive exceeds total allowed size');
      }
      return true;
    }
  });

  const decoder = new TextDecoder('utf-8');
  const result: Record<string, Uint8Array | string> = {};
  for (const [rawKey, data] of Object.entries(unzipped)) {
    const clean = sanitizeRelativePath(rawKey);
    if (!clean) continue;
    result[clean] = isTextExtension(clean) ? decoder.decode(data) : data;
  }
  return result;
}

/**
 * Intelligently extracts single GitHub repos, multi-project workspace backups,
 * or ZIP bundles containing nested .zip apps into clean project bundles.
 */
export function unpackSmartProjectBundles(
  buffer: Uint8Array,
  archiveName: string
): ImportedProjectBundle[] {
  const raw = safeUnzipRaw(buffer);
  const paths = Object.keys(raw);
  if (paths.length === 0) {
    throw new Error('ZIP archive is empty or only contains ignored folders (node_modules/.git)');
  }

  const defaultName = archiveName.replace(/\.zip$/i, '').replace(/-(main|master)$/i, '') || 'Imported App';

  // Case 1: Archive contains nested .zip files (e.g., user zipped multiple GitHub zips together)
  const zipPaths = paths.filter((p) => /\.zip$/i.test(p) && raw[p] instanceof Uint8Array);
  if (zipPaths.length > 0 && zipPaths.length === paths.length) {
    const bundles: ImportedProjectBundle[] = [];
    for (const zp of zipPaths) {
      const innerData = raw[zp] as Uint8Array;
      const innerName = (zp.split('/').pop() || 'Project').replace(/\.zip$/i, '');
      bundles.push(...unpackSmartProjectBundles(innerData, innerName));
    }
    return bundles;
  }

  // Case 2: All files share a single top-level directory (classic GitHub repo-main.zip)
  const firstRoot = paths[0].split('/')[0];
  const hasSingleRoot = firstRoot && paths.every((p) => p.startsWith(firstRoot + '/'));
  if (hasSingleRoot) {
    const stripped: Record<string, Uint8Array | string> = {};
    const prefixLen = firstRoot.length + 1;
    for (const [p, v] of Object.entries(raw)) {
      const rel = p.slice(prefixLen);
      if (rel) stripped[rel] = v;
    }
    const cleanRootName = firstRoot.replace(/-(main|master)$/i, '') || defaultName;
    return [{ name: cleanRootName, files: stripped }];
  }

  // Case 3: Multi-project archive where top-level folders look like separate projects
  const buckets = new Map<string, Record<string, Uint8Array | string>>();
  const rootFiles: Record<string, Uint8Array | string> = {};
  for (const [p, v] of Object.entries(raw)) {
    const slash = p.indexOf('/');
    if (slash <= 0) {
      rootFiles[p] = v;
    } else {
      const top = p.slice(0, slash);
      const rest = p.slice(slash + 1);
      const map = buckets.get(top) || {};
      map[rest] = v;
      buckets.set(top, map);
    }
  }

  const folderEntries = Array.from(buckets.entries());
  const projectRoots = folderEntries.filter(([, files]) => {
    const keys = Object.keys(files);
    return keys.some((k) => /^(index\.html?|package\.json|src\/index\.|src\/main\.|app\/page\.)/i.test(k));
  });

  if (Object.keys(rootFiles).length === 0 && projectRoots.length >= 2 && projectRoots.length === folderEntries.length) {
    return folderEntries.map(([name, files]) => ({
      name: name.replace(/-(main|master)$/i, '') || name,
      files
    }));
  }

  // Case 4: Standard flat project at ZIP root
  return [{ name: defaultName, files: raw }];
}

export function buildZipBlob(files: Record<string, Uint8Array | string>): Blob {
  const encoder = new TextEncoder();
  const payload: Record<string, Uint8Array> = {};
  for (const [path, val] of Object.entries(files)) {
    const clean = sanitizeRelativePath(path);
    payload[clean] = typeof val === 'string' ? encoder.encode(val) : val;
  }
  const zipped = zipSync(payload, { level: 6 });
  return new Blob([new Uint8Array(zipped)], { type: 'application/zip' });
}

export async function exportProjectAsZip(projectId: string): Promise<Blob> {
  const map = await StorageEngine.exportProjectMap(projectId);
  return buildZipBlob(map);
}

/**
 * Off-main-thread ZIP unpacking using a dedicated Web Worker when available,
 * falling back to synchronous unpacking in environments without Worker support.
 */
export async function safeUnzipAsync(
  buffer: Uint8Array,
  options?: { preserveRoot?: boolean }
): Promise<Record<string, Uint8Array | string>> {
  const preserveRoot = options?.preserveRoot ?? false;
  if (typeof Worker === 'undefined') {
    return preserveRoot ? safeUnzipRaw(buffer) : safeUnzip(buffer);
  }
  return new Promise((resolve, reject) => {
    let worker: Worker | null = null;
    const reqId = Date.now() + Math.random();
    try {
      worker = new Worker(new URL('../workers/archiveWorker.ts', import.meta.url), {
        type: 'module'
      });
      const copy = buffer.slice().buffer;
      worker.onmessage = (event: MessageEvent<{ id: number; ok: boolean; files?: Record<string, Uint8Array | string>; error?: string }>) => {
        if (event.data?.id !== reqId) return;
        worker?.terminate();
        if (event.data.ok && event.data.files) {
          resolve(event.data.files);
        } else {
          reject(new Error(event.data.error || 'Archive extraction failed'));
        }
      };
      worker.onerror = () => {
        worker?.terminate();
        try {
          resolve(preserveRoot ? safeUnzipRaw(buffer) : safeUnzip(buffer));
        } catch (err) {
          reject(err);
        }
      };
      worker.onmessageerror = () => {
        worker?.terminate();
        try {
          resolve(preserveRoot ? safeUnzipRaw(buffer) : safeUnzip(buffer));
        } catch (err) {
          reject(err);
        }
      };
      worker.postMessage({ id: reqId, buffer: copy, preserveRoot }, [copy]);
    } catch {
      worker?.terminate();
      try {
        resolve(preserveRoot ? safeUnzipRaw(buffer) : safeUnzip(buffer));
      } catch (err) {
        reject(err);
      }
    }
  });
}

export async function unpackSmartZipAsync(
  buffer: Uint8Array,
  archiveName: string
): Promise<ImportedProjectBundle[]> {
  if (typeof Worker === 'undefined') {
    return unpackSmartProjectBundles(buffer, archiveName);
  }
  return new Promise((resolve, reject) => {
    let worker: Worker | null = null;
    const reqId = Date.now() + Math.random();
    try {
      worker = new Worker(new URL('../workers/archiveWorker.ts', import.meta.url), {
        type: 'module'
      });
      const copy = buffer.slice().buffer;
      worker.onmessage = (
        event: MessageEvent<{ id: number; ok: boolean; bundles?: ImportedProjectBundle[]; error?: string }>
      ) => {
        if (event.data?.id !== reqId) return;
        worker?.terminate();
        if (event.data.ok && event.data.bundles) {
          resolve(event.data.bundles);
        } else {
          reject(new Error(event.data.error || 'Archive extraction failed'));
        }
      };
      worker.onerror = () => {
        worker?.terminate();
        try {
          resolve(unpackSmartProjectBundles(buffer, archiveName));
        } catch (err) {
          reject(err);
        }
      };
      worker.onmessageerror = () => {
        worker?.terminate();
        try {
          resolve(unpackSmartProjectBundles(buffer, archiveName));
        } catch (err) {
          reject(err);
        }
      };
      worker.postMessage({ id: reqId, buffer: copy, smartBundles: true, archiveName }, [copy]);
    } catch {
      worker?.terminate();
      try {
        resolve(unpackSmartProjectBundles(buffer, archiveName));
      } catch (err) {
        reject(err);
      }
    }
  });
}
