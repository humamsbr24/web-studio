import { openDB, type IDBPDatabase } from 'idb';
import { getExtension, getMimeType, isTextExtension, sanitizeRelativePath } from '../security/SecurityLayer';
import type { FavoriteItem, ProjectMeta, RecentItem, StorageStats, VirtualFileEntry } from '../types/studio';

const DB_NAME = 'webstudio-pro';
const DB_VERSION = 2;
const LEGACY_DB_NAME = 'webstudio';

interface WebStudioDB {
  projects: {
    key: string;
    value: ProjectMeta;
  };
  files: {
    key: string; // `${projectId}:${relativePath}`
    value: {
      key: string;
      projectId: string;
      path: string;
      size: number;
      updatedAt: number;
      blob: Blob;
    };
    indexes: { 'by-project': string };
  };
  recent: {
    key: string;
    value: RecentItem;
  };
  favorites: {
    key: string;
    value: FavoriteItem;
  };
  settings: {
    key: string;
    value: { key: string; value: unknown };
  };
}

let dbPromise: Promise<IDBPDatabase<WebStudioDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<WebStudioDB>> {
  if (!dbPromise) {
    dbPromise = openDB<WebStudioDB>(DB_NAME, DB_VERSION, {
      upgrade(db, _oldVersion, _newVersion, tx) {
        if (!db.objectStoreNames.contains('projects')) {
          db.createObjectStore('projects', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('files')) {
          const filesStore = db.createObjectStore('files', { keyPath: 'key' });
          filesStore.createIndex('by-project', 'projectId');
        } else {
          const filesStore = tx.objectStore('files');
          if (!filesStore.indexNames.contains('by-project')) {
            filesStore.createIndex('by-project', 'projectId');
          }
        }
        if (!db.objectStoreNames.contains('recent')) {
          db.createObjectStore('recent', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('favorites')) {
          db.createObjectStore('favorites', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      },
      terminated() {
        dbPromise = null;
      }
    }).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

export function isOpfsSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    !!navigator.storage &&
    typeof navigator.storage.getDirectory === 'function' &&
    typeof FileSystemFileHandle !== 'undefined' &&
    'createWritable' in FileSystemFileHandle.prototype
  );
}

async function getOpfsProjectDir(projectId: string, create = false): Promise<FileSystemDirectoryHandle | null> {
  if (!isOpfsSupported()) return null;
  try {
    const root = await navigator.storage.getDirectory();
    const projectsRoot = await root.getDirectoryHandle('ws-projects', { create });
    return await projectsRoot.getDirectoryHandle(projectId, { create });
  } catch {
    return null;
  }
}

async function readOpfsFile(projectId: string, relPath: string): Promise<File | null> {
  const dir = await getOpfsProjectDir(projectId, false);
  if (!dir) return null;
  try {
    const clean = sanitizeRelativePath(relPath);
    const parts = clean.split('/');
    const fileName = parts.pop()!;
    let current = dir;
    for (const part of parts) {
      current = await current.getDirectoryHandle(part, { create: false });
    }
    const fh = await current.getFileHandle(fileName, { create: false });
    return await fh.getFile();
  } catch {
    return null;
  }
}

async function deleteOpfsFile(projectId: string, relPath: string): Promise<void> {
  const dir = await getOpfsProjectDir(projectId, false);
  if (!dir) return;
  try {
    const clean = sanitizeRelativePath(relPath);
    const parts = clean.split('/');
    const fileName = parts.pop()!;
    let current = dir;
    for (const part of parts) {
      current = await current.getDirectoryHandle(part, { create: false });
    }
    await current.removeEntry(fileName, { recursive: true });
  } catch {
    // ignore missing
  }
}

async function listOpfsEntries(dir: FileSystemDirectoryHandle, prefix = ''): Promise<VirtualFileEntry[]> {
  const entries: VirtualFileEntry[] = [];
  try {
    for await (const [name, handle] of (dir as unknown as { entries(): AsyncIterable<[string, FileSystemHandle]> }).entries()) {
      const rel = prefix ? `${prefix}/${name}` : name;
      if (handle.kind === 'directory') {
        entries.push({
          path: rel,
          name,
          isDir: true,
          size: 0,
          updatedAt: Date.now(),
          mime: 'inode/directory',
          ext: ''
        });
        const children = await listOpfsEntries(handle as FileSystemDirectoryHandle, rel);
        entries.push(...children);
      } else {
        const f = await (handle as FileSystemFileHandle).getFile();
        entries.push({
          path: rel,
          name,
          isDir: false,
          size: f.size,
          updatedAt: f.lastModified,
          mime: getMimeType(rel),
          ext: getExtension(rel)
        });
      }
    }
  } catch {
    // ignore missing or permission-restricted OPFS entries
  }
  return entries;
}

async function readOpfsBlobsMap(
  dir: FileSystemDirectoryHandle,
  prefix = '',
  out = new Map<string, Blob>()
): Promise<Map<string, Blob>> {
  try {
    for await (const [name, handle] of (dir as unknown as { entries(): AsyncIterable<[string, FileSystemHandle]> }).entries()) {
      const rel = prefix ? `${prefix}/${name}` : name;
      if (handle.kind === 'directory') {
        await readOpfsBlobsMap(handle as FileSystemDirectoryHandle, rel, out);
      } else if (!rel.endsWith('/.keep')) {
        const f = await (handle as FileSystemFileHandle).getFile();
        out.set(rel, f);
      }
    }
  } catch {
    // ignore missing or permission-restricted OPFS entries
  }
  return out;
}

function toFileBlob(cleanPath: string, data: string | Uint8Array | Blob): Blob {
  if (typeof data === 'string') {
    return new Blob([data], { type: getMimeType(cleanPath) });
  }
  if (data instanceof Blob) {
    return data;
  }
  return new Blob([new Uint8Array(data)], { type: getMimeType(cleanPath) });
}

export function detectBestEntryPointFromPaths(paths: string[]): string | undefined {
  const candidates = [
    'index.html',
    'index.htm',
    'public/index.html',
    'dist/index.html',
    'build/index.html',
    'src/index.html',
    'src/main.tsx',
    'src/App.tsx',
    'src/index.tsx',
    'src/main.ts',
    'src/index.ts',
    'src/index.js',
    'src/app/page.tsx',
    'app/page.tsx',
    'pages/index.tsx',
    'index.tsx',
    'index.ts',
    'app.ts',
    'main.ts',
    'index.js',
    'app.js',
    'main.js',
    'script.js'
  ];
  for (const c of candidates) {
    if (paths.includes(c)) return c;
  }
  const anyHtml = paths.filter((p) => /\.html?$/i.test(p)).sort((a, b) => a.split('/').length - b.split('/').length)[0];
  if (anyHtml) return anyHtml;
  const anyJsTs = paths.find((p) => /\.(tsx|ts|jsx|js|mjs)$/i.test(p));
  if (anyJsTs) return anyJsTs;
  return paths.find((p) => /\.(svg|md|markdown|json)$/i.test(p));
}

export class StorageEngine {
  static async listProjects(): Promise<ProjectMeta[]> {
    const db = await getDb();
    const list = await db.getAll('projects');
    return list.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  static async getProject(id: string): Promise<ProjectMeta | undefined> {
    const db = await getDb();
    return db.get('projects', id);
  }

  static async saveProjectMeta(meta: ProjectMeta): Promise<void> {
    const db = await getDb();
    await db.put('projects', meta);
  }

  static async createProject(
    name: string,
    initialFiles?: Record<string, string | Uint8Array | Blob>,
    entryPoint?: string
  ): Promise<ProjectMeta> {
    const id = crypto.randomUUID ? crypto.randomUUID() : `proj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const now = Date.now();
    const keys = initialFiles ? Object.keys(initialFiles) : [];
    const resolvedEntry = entryPoint || detectBestEntryPointFromPaths(keys) || 'index.html';
    const meta: ProjectMeta = {
      id,
      name,
      entryPoint: resolvedEntry,
      createdAt: now,
      updatedAt: now,
      fileCount: 0,
      totalBytes: 0,
      storageBackend: 'idb'
    };
    await this.saveProjectMeta(meta);
    if (initialFiles && keys.length > 0) {
      await this.writeFilesBatch(id, initialFiles);
    }
    return (await this.getProject(id)) || meta;
  }

  static async deleteProject(projectId: string): Promise<void> {
    const db = await getDb();
    const meta = await db.get('projects', projectId);
    await db.delete('projects', projectId);
    const tx = db.transaction('files', 'readwrite');
    const idx = tx.store.index('by-project');
    for await (const cursor of idx.iterate(projectId)) {
      await cursor.delete();
    }
    await tx.done;

    if (meta?.storageBackend === 'opfs' && isOpfsSupported()) {
      try {
        const root = await navigator.storage.getDirectory();
        const projectsRoot = await root.getDirectoryHandle('ws-projects', { create: false });
        await projectsRoot.removeEntry(projectId, { recursive: true });
      } catch {
        // ignore
      }
    }
  }

  /**
   * High-speed single-transaction batch write.
   */
  static async writeFilesBatch(
    projectId: string,
    files: Record<string, string | Uint8Array | Blob>
  ): Promise<void> {
    const entries = Object.entries(files);
    if (entries.length === 0) return;

    const now = Date.now();
    const db = await getDb();
    const tx = db.transaction('files', 'readwrite');
    const ops: Array<Promise<unknown>> = [];

    for (const [rawPath, data] of entries) {
      const clean = sanitizeRelativePath(rawPath);
      const blob = toFileBlob(clean, data);
      ops.push(
        tx.store.put({
          key: `${projectId}:${clean}`,
          projectId,
          path: clean,
          size: blob.size,
          updatedAt: now,
          blob
        })
      );
    }

    await Promise.all(ops);
    await tx.done;
    await this.recomputeProjectStats(projectId);
  }

  static async writeFile(projectId: string, relPath: string, data: string | Uint8Array | Blob): Promise<void> {
    const clean = sanitizeRelativePath(relPath);
    const blob = toFileBlob(clean, data);
    const db = await getDb();
    await db.put('files', {
      key: `${projectId}:${clean}`,
      projectId,
      path: clean,
      size: blob.size,
      updatedAt: Date.now(),
      blob
    });
    await this.recomputeProjectStats(projectId);
  }

  static async readFileBlob(projectId: string, relPath: string): Promise<Blob | null> {
    const clean = sanitizeRelativePath(relPath);
    const db = await getDb();
    const rec = await db.get('files', `${projectId}:${clean}`);
    if (rec) return rec.blob;

    const meta = await db.get('projects', projectId);
    if (meta?.storageBackend === 'opfs') {
      const opfsFile = await readOpfsFile(projectId, clean);
      return opfsFile || null;
    }
    return null;
  }

  static async readFileText(projectId: string, relPath: string): Promise<string | null> {
    const blob = await this.readFileBlob(projectId, relPath);
    if (!blob) return null;
    return blob.text();
  }

  /**
   * Reads every non-marker file in a project in a single IndexedDB pass.
   */
  static async readAllProjectFiles(projectId: string): Promise<Map<string, Blob>> {
    const map = new Map<string, Blob>();
    const db = await getDb();
    const meta = await db.get('projects', projectId);
    const idx = db.transaction('files', 'readonly').store.index('by-project');
    for await (const cursor of idx.iterate(projectId)) {
      const rec = cursor.value;
      if (!rec.path.endsWith('/.keep')) {
        map.set(rec.path, rec.blob);
      }
    }

    if (meta?.storageBackend === 'opfs') {
      const opfsDir = await getOpfsProjectDir(projectId, false);
      if (opfsDir) {
        const opfsMap = await readOpfsBlobsMap(opfsDir);
        for (const [p, blob] of opfsMap.entries()) {
          if (!map.has(p)) map.set(p, blob);
        }
      }
    }

    return map;
  }

  static async deleteFile(projectId: string, relPath: string): Promise<void> {
    const clean = sanitizeRelativePath(relPath);
    const db = await getDb();
    const meta = await db.get('projects', projectId);
    if (meta?.storageBackend === 'opfs') {
      await deleteOpfsFile(projectId, clean);
    }
    const tx = db.transaction('files', 'readwrite');
    const idx = tx.store.index('by-project');
    for await (const cursor of idx.iterate(projectId)) {
      if (cursor.value.path === clean || cursor.value.path.startsWith(clean + '/')) {
        await cursor.delete();
      }
    }
    await tx.done;
    await this.recomputeProjectStats(projectId);
  }

  static async listFiles(projectId: string): Promise<VirtualFileEntry[]> {
    const map = new Map<string, VirtualFileEntry>();
    const db = await getDb();
    const meta = await db.get('projects', projectId);
    const idx = db.transaction('files', 'readonly').store.index('by-project');
    for await (const cursor of idx.iterate(projectId)) {
      const rec = cursor.value;
      if (rec.path.endsWith('/.keep')) continue;
      map.set(rec.path, {
        path: rec.path,
        name: rec.path.split('/').pop() || rec.path,
        isDir: false,
        size: rec.size,
        updatedAt: rec.updatedAt,
        mime: getMimeType(rec.path),
        ext: getExtension(rec.path)
      });
    }

    if (meta?.storageBackend === 'opfs') {
      const opfsDir = await getOpfsProjectDir(projectId, false);
      if (opfsDir) {
        const opfsList = await listOpfsEntries(opfsDir);
        for (const item of opfsList) {
          if (!item.path.endsWith('/.keep') && !map.has(item.path)) {
            map.set(item.path, item);
          }
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.path.localeCompare(b.path);
    });
  }

  static async recomputeProjectStats(projectId: string): Promise<void> {
    const meta = await this.getProject(projectId);
    if (!meta) return;
    const entries = await this.listFiles(projectId);
    const files = entries.filter((e) => !e.isDir);
    meta.fileCount = files.length;
    meta.totalBytes = files.reduce((acc, f) => acc + f.size, 0);
    meta.updatedAt = Date.now();
    if (!meta.entryPoint || !files.some((f) => f.path === meta.entryPoint)) {
      meta.entryPoint = detectBestEntryPointFromPaths(files.map((f) => f.path)) || meta.entryPoint;
    }
    await this.saveProjectMeta(meta);
  }

  static async migrateLegacyProjectsIfNeeded(): Promise<number> {
    const db = await getDb();
    const flag = await db.get('settings', 'legacyMigratedV1');
    if (flag?.value === true) return 0;

    let migratedCount = 0;
    try {
      const idbApi = indexedDB as unknown as {
        databases?: () => Promise<Array<{ name?: string }>>;
      };
      if (typeof idbApi.databases === 'function') {
        const list = await idbApi.databases();
        if (!list.some((d) => d.name === LEGACY_DB_NAME)) {
          await db.put('settings', { key: 'legacyMigratedV1', value: true });
          return 0;
        }
      }

      const legacyReq = indexedDB.open(LEGACY_DB_NAME, 1);
      const legacyDb = await new Promise<IDBDatabase | null>((resolve) => {
        legacyReq.onupgradeneeded = () => {
          legacyReq.transaction?.abort();
          resolve(null);
        };
        legacyReq.onsuccess = () => resolve(legacyReq.result);
        legacyReq.onerror = () => resolve(null);
      });

      if (legacyDb && legacyDb.objectStoreNames.contains('p')) {
        const legacyProjects = await new Promise<Array<{ id: string; name: string; files: Record<string, string | { b: string }>; updated: number }>>((resolve) => {
          const tx = legacyDb.transaction('p', 'readonly');
          const req = tx.objectStore('p').getAll();
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => resolve([]);
        });

        for (const lp of legacyProjects) {
          const existing = await this.getProject(lp.id);
          if (existing) continue;
          const batch: Record<string, string | Blob> = {};
          for (const [path, val] of Object.entries(lp.files || {})) {
            if (typeof val === 'string') {
              batch[path] = val;
            } else if (val && typeof val === 'object' && typeof val.b === 'string') {
              const res = await fetch(val.b);
              batch[path] = await res.blob();
            }
          }
          const meta: ProjectMeta = {
            id: lp.id,
            name: lp.name || 'Imported Legacy Project',
            entryPoint: detectBestEntryPointFromPaths(Object.keys(batch)) || 'index.html',
            createdAt: lp.updated || Date.now(),
            updatedAt: lp.updated || Date.now(),
            fileCount: 0,
            totalBytes: 0,
            storageBackend: 'idb'
          };
          await this.saveProjectMeta(meta);
          await this.writeFilesBatch(lp.id, batch);
          migratedCount++;
        }
        legacyDb.close();
      }
      await db.put('settings', { key: 'legacyMigratedV1', value: true });
    } catch {
      // Non-fatal
    }
    return migratedCount;
  }

  static async addRecent(item: RecentItem): Promise<void> {
    const db = await getDb();
    await db.put('recent', item);
    const all = (await db.getAll('recent')).sort((a, b) => b.openedAt - a.openedAt);
    if (all.length > 30) {
      for (const old of all.slice(30)) {
        await db.delete('recent', old.id);
      }
    }
  }

  static async listRecent(): Promise<RecentItem[]> {
    const db = await getDb();
    return (await db.getAll('recent')).sort((a, b) => b.openedAt - a.openedAt);
  }

  static async toggleFavorite(item: FavoriteItem): Promise<boolean> {
    const db = await getDb();
    const existing = await db.get('favorites', item.id);
    if (existing) {
      await db.delete('favorites', item.id);
      return false;
    }
    await db.put('favorites', item);
    return true;
  }

  static async listFavorites(): Promise<FavoriteItem[]> {
    const db = await getDb();
    return (await db.getAll('favorites')).sort((a, b) => b.addedAt - a.addedAt);
  }

  static async getStorageStats(platform: 'pwa' | 'tauri'): Promise<StorageStats> {
    let usageBytes = 0;
    let quotaBytes = 0;
    let persisted = false;
    if (navigator.storage?.estimate) {
      try {
        const est = await navigator.storage.estimate();
        usageBytes = est.usage || 0;
        quotaBytes = est.quota || 0;
      } catch {
        // ignore
      }
    }
    if (navigator.storage?.persisted) {
      try {
        persisted = await navigator.storage.persisted();
      } catch {
        // ignore
      }
    }
    return {
      usageBytes,
      quotaBytes,
      persisted,
      opfsAvailable: isOpfsSupported(),
      indexedDbAvailable: typeof indexedDB !== 'undefined',
      platform
    };
  }

  static async requestPersistence(): Promise<boolean> {
    if (!navigator.storage?.persist) return false;
    try {
      return await navigator.storage.persist();
    } catch {
      return false;
    }
  }

  static async exportProjectMap(projectId: string): Promise<Record<string, Uint8Array | string>> {
    const allBlobs = await this.readAllProjectFiles(projectId);
    const out: Record<string, Uint8Array | string> = {};
    for (const [path, blob] of allBlobs.entries()) {
      if (isTextExtension(path)) {
        out[path] = await blob.text();
      } else {
        out[path] = new Uint8Array(await blob.arrayBuffer());
      }
    }
    return out;
  }
}
