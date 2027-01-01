export type SectionId = 'projects' | 'files' | 'editor' | 'run' | 'convert' | 'settings';

export type Language = 'ar' | 'en';
export type ThemeMode = 'dark' | 'light';
export type PlatformKind = 'pwa' | 'tauri';

export interface ProjectMeta {
  id: string;
  name: string;
  entryPoint?: string;
  createdAt: number;
  updatedAt: number;
  fileCount: number;
  totalBytes: number;
  storageBackend: 'opfs' | 'idb';
}

export interface VirtualFileEntry {
  path: string;
  name: string;
  isDir: boolean;
  size: number;
  updatedAt: number;
  mime: string;
  ext: string;
}

export interface RecentItem {
  id: string;
  kind: 'project' | 'file';
  name: string;
  path?: string;
  projectId?: string;
  openedAt: number;
  meta?: string;
}

export interface FavoriteItem {
  id: string;
  kind: 'project' | 'file';
  name: string;
  path?: string;
  projectId?: string;
  addedAt: number;
}

export interface StorageStats {
  usageBytes: number;
  quotaBytes: number;
  persisted: boolean;
  opfsAvailable: boolean;
  indexedDbAvailable: boolean;
  platform: PlatformKind;
}

export type FileClassification =
  | 'runnable'
  | 'code'
  | 'previewable'
  | 'extractable'
  | 'binary';
