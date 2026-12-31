import { openDB, type IDBPDatabase } from 'idb';
import { getExtension, getMimeType, isTextExtension, sanitizeRelativePath } from '../security/SecurityLayer';
import type { FavoriteItem, ProjectMeta, RecentItem, StorageStats, VirtualFileEntry } from '../types/studio';

const DB_NAME = 'webstudio-pro';
const DB_VERSION = 1;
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
      upgrade(db) {
        if (!db.objectStoreNames.contains('projects')) {
          db.createObjectStore('projects', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('files')) {
          const filesStore = db.createObjectStore('files', { keyPath: 'key' });
          filesStore.createIndex('by-project', 'projectId');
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
      }
    });
  }
  return dbPromise;
}

export function isOpfsSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.storage && typeof navigator.storage.getDirectory === 'function';
}

export function isFsAccessSupported(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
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

async function writeOpfsFile(projectId: string, relPath: string, data: Uint8Array | Blob | string): Promise<boolean> {
  const dir = await getOpfsProjectDir(projectId, true);
  if (!dir) return false;
  try {
    const clean = sanitizeRelativePath(relPath);
    const parts = clean.split('/');
    const fileName = parts.pop()!;
    let current = dir;
    for (const part of parts) {
      current = await current.getDirectoryHandle(part, { create: true });
    }
    const fh = await current.getFileHandle(fileName, { create: true });
    const writable = await fh.createWritable();
    const blob = typeof data === 'string' ? new Blob([data], { type: getMimeType(clean) }) : data instanceof Blob ? data : new Blob([new Uint8Array(data)]);
    await writable.write(blob);
    await writable.close();
    return true;
  } catch {
    return false;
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
  return entries;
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

  static async createProject(name: string, initialFiles?: Record<string, string | Uint8Array | Blob>): Promise<ProjectMeta> {
    const id = crypto.randomUUID ? crypto.randomUUID() : `proj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const now = Date.now();
    const backend: 'opfs' | 'idb' = isOpfsSupported() ? 'opfs' : 'idb';
    const meta: ProjectMeta = {
      id,
      name,
      entryPoint: 'index.html',
      createdAt: now,
      updatedAt: now,
      fileCount: 0,
      totalBytes: 0,
      storageBackend: backend
    };
    await this.saveProjectMeta(meta);
    if (initialFiles) {
      for (const [p, content] of Object.entries(initialFiles)) {
        await this.writeFile(id, p, content);
      }
    }
    return (await this.getProject(id)) || meta;
  }

  static async deleteProject(projectId: string): Promise<void> {
    const db = await getDb();
    await db.delete('projects', projectId);
    const tx = db.transaction('files', 'readwrite');
    const idx = tx.store.index('by-project');
    for await (const cursor of idx.iterate(projectId)) {
      await cursor.delete();
    }
    await tx.done;

    if (isOpfsSupported()) {
      try {
        const root = await navigator.storage.getDirectory();
        const projectsRoot = await root.getDirectoryHandle('ws-projects', { create: false });
        await projectsRoot.removeEntry(projectId, { recursive: true });
      } catch {
        // ignore
      }
    }
  }

  static async writeFile(projectId: string, relPath: string, data: string | Uint8Array | Blob): Promise<void> {
    const clean = sanitizeRelativePath(relPath);
    const blob =
      typeof data === 'string'
        ? new Blob([data], { type: getMimeType(clean) })
        : data instanceof Blob
          ? data
          : new Blob([new Uint8Array(data)], { type: getMimeType(clean) });

    const wroteOpfs = await writeOpfsFile(projectId, clean, blob);
    if (!wroteOpfs) {
      const db = await getDb();
      await db.put('files', {
        key: `${projectId}:${clean}`,
        projectId,
        path: clean,
        size: blob.size,
        updatedAt: Date.now(),
        blob
      });
    }
    await this.recomputeProjectStats(projectId);
  }

  static async readFileBlob(projectId: string, relPath: string): Promise<Blob | null> {
    const clean = sanitizeRelativePath(relPath);
    const opfsFile = await readOpfsFile(projectId, clean);
    if (opfsFile) return opfsFile;
    const db = await getDb();
    const rec = await db.get('files', `${projectId}:${clean}`);
    return rec ? rec.blob : null;
  }

  static async readFileText(projectId: string, relPath: string): Promise<string | null> {
    const blob = await this.readFileBlob(projectId, relPath);
    if (!blob) return null;
    return blob.text();
  }

  static async deleteFile(projectId: string, relPath: string): Promise<void> {
    const clean = sanitizeRelativePath(relPath);
    await deleteOpfsFile(projectId, clean);
    const db = await getDb();
    // Delete exact file or directory prefix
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
    const opfsDir = await getOpfsProjectDir(projectId, false);
    const map = new Map<string, VirtualFileEntry>();

    if (opfsDir) {
      const opfsList = await listOpfsEntries(opfsDir);
      for (const item of opfsList) {
        if (!item.path.endsWith('/.keep')) {
          map.set(item.path, item);
        }
      }
    }

    const db = await getDb();
    const idx = db.transaction('files', 'readonly').store.index('by-project');
    for await (const cursor of idx.iterate(projectId)) {
      const rec = cursor.value;
      if (rec.path.endsWith('/.keep')) continue;
      if (!map.has(rec.path)) {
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
    await this.saveProjectMeta(meta);
  }

  /**
   * Migrates projects from legacy Web Studio v1 IndexedDB (`webstudio` / store `p`)
   * without deleting or corrupting original data until migration succeeds.
   */
  static async migrateLegacyProjectsIfNeeded(): Promise<number> {
    const db = await getDb();
    const flag = await db.get('settings', 'legacyMigratedV1');
    if (flag?.value === true) return 0;

    let migratedCount = 0;
    try {
      const legacyReq = indexedDB.open(LEGACY_DB_NAME, 1);
      const legacyDb = await new Promise<IDBDatabase | null>((resolve) => {
        legacyReq.onupgradeneeded = () => {
          // Do not create legacy store if it didn't exist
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
          const meta: ProjectMeta = {
            id: lp.id,
            name: lp.name || 'Imported Legacy Project',
            createdAt: lp.updated || Date.now(),
            updatedAt: lp.updated || Date.now(),
            fileCount: 0,
            totalBytes: 0,
            storageBackend: isOpfsSupported() ? 'opfs' : 'idb'
          };
          await this.saveProjectMeta(meta);
          for (const [path, val] of Object.entries(lp.files || {})) {
            if (typeof val === 'string') {
              await this.writeFile(lp.id, path, val);
            } else if (val && typeof val === 'object' && typeof val.b === 'string') {
              const res = await fetch(val.b);
              const blob = await res.blob();
              await this.writeFile(lp.id, path, blob);
            }
          }
          migratedCount++;
        }
        legacyDb.close();
      }
      await db.put('settings', { key: 'legacyMigratedV1', value: true });
    } catch {
      // Keep non-fatal; can retry next launch
    }
    return migratedCount;
  }

  static async addRecent(item: RecentItem): Promise<void> {
    const db = await getDb();
    await db.put('recent', item);
    const all = (await db.getAll('recent')).sort((a, b) => b.openedAt - a.openedAt);
    if (all.length > 50) {
      for (const old of all.slice(50)) {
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
      fsAccessAvailable: isFsAccessSupported(),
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
    const entries = await this.listFiles(projectId);
    const out: Record<string, Uint8Array | string> = {};
    for (const entry of entries) {
      if (entry.isDir) continue;
      const blob = await this.readFileBlob(projectId, entry.path);
      if (!blob) continue;
      if (isTextExtension(entry.path)) {
        out[entry.path] = await blob.text();
      } else {
        out[entry.path] = new Uint8Array(await blob.arrayBuffer());
      }
    }
    return out;
  }
}
