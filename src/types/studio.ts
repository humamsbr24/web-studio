export type SectionId =
  | 'dashboard'
  | 'files'
  | 'runtime'
  | 'editor'
  | 'database'
  | 'spreadsheet'
  | 'documents'
  | 'media'
  | 'archives'
  | 'analyzer'
  | 'recent'
  | 'favorites'
  | 'settings';

export type Language = 'ar' | 'en';
export type ThemeMode = 'dark' | 'light';
export type ViewMode = 'grid' | 'list' | 'details';
export type PlatformKind = 'pwa' | 'tauri';
export type DeviceClass = 'desktop' | 'tablet' | 'mobile';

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
  kind: 'project' | 'file' | 'database';
  name: string;
  path?: string;
  projectId?: string;
  openedAt: number;
  meta?: string;
}

export interface FavoriteItem {
  id: string;
  kind: 'project' | 'file' | 'database';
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
  fsAccessAvailable: boolean;
  indexedDbAvailable: boolean;
  platform: PlatformKind;
}

export type FileClassification =
  | 'runnable'
  | 'previewable'
  | 'analyzable'
  | 'extractable'
  | 'external_app'
  | 'unsupported';

export interface DatabaseCapabilities {
  read: boolean;
  write: boolean;
  sql: boolean;
  streaming: boolean;
  partialRead: boolean;
  exportCsv: boolean;
  exportJson: boolean;
  note?: string;
}

export interface ColumnInfo {
  name: string;
  type: string;
  nullable?: boolean;
  primaryKey?: boolean;
  length?: number;
  decimals?: number;
}

export interface IndexInfo {
  name: string;
  columns: string[];
  unique?: boolean;
}

export interface ForeignKeyInfo {
  column: string;
  refTable: string;
  refColumn: string;
}

export interface TableSchema {
  name: string;
  rowCount?: number;
  columns: ColumnInfo[];
  indexes: IndexInfo[];
  foreignKeys: ForeignKeyInfo[];
}

export interface DatabaseInspection {
  engineId: string;
  engineName: string;
  fileName: string;
  fileSize: number;
  tableCount: number;
  approxTotalRows?: number;
  encoding?: string;
  capabilities: DatabaseCapabilities;
  warnings: string[];
}

export interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
  totalRows?: number;
  executionMs: number;
  truncated?: boolean;
}

export interface IDatabaseAdapter {
  readonly id: string;
  readonly name: string;
  readonly extensions: string[];
  readonly capabilities: DatabaseCapabilities;

  detect(fileName: string, headerBytes: Uint8Array): boolean;
  inspect(file: File | { name: string; size: number; data: Uint8Array }): Promise<DatabaseInspection>;
  open(file: File | { name: string; size: number; data: Uint8Array }): Promise<void>;
  listTables(): Promise<string[]>;
  getSchema(tableName: string): Promise<TableSchema>;
  query(sql: string, params?: unknown[], limit?: number, offset?: number): Promise<QueryResult>;
  readTablePage(tableName: string, offset: number, limit: number, search?: string): Promise<QueryResult>;
  insert?(tableName: string, row: Record<string, unknown>): Promise<void>;
  update?(tableName: string, pkColumn: string, pkValue: unknown, row: Record<string, unknown>): Promise<void>;
  delete?(tableName: string, pkColumn: string, pkValue: unknown): Promise<void>;
  exportTable?(tableName: string, format: 'csv' | 'json'): Promise<Blob>;
  backup?(): Promise<Blob>;
  close(): Promise<void>;
}
