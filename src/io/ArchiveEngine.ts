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
  compressedSize?: number;
  isDir: boolean;
}

/**
 * Safely unpacks a ZIP archive into a map of sanitized relative paths -> Uint8Array/string
 * with Zip Slip, Zip Bomb, and file count protections, preserving Arabic UTF-8 filenames.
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
      if (/(^|\/)(__MACOSX|node_modules|\.git)\/|\.DS_Store$/i.test(file.name)) return false;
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
  // Strip common single root folder if all files share it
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
 * falling back to synchronous safeUnzip in environments without Worker support.
 */
export async function safeUnzipAsync(
  buffer: Uint8Array
): Promise<Record<string, Uint8Array | string>> {
  if (typeof Worker === 'undefined') {
    return safeUnzip(buffer);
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
          resolve(safeUnzip(buffer));
        } catch (err) {
          reject(err);
        }
      };
      worker.postMessage({ id: reqId, buffer: copy }, [copy]);
    } catch {
      worker?.terminate();
      try {
        resolve(safeUnzip(buffer));
      } catch (err) {
        reject(err);
      }
    }
  });
}
