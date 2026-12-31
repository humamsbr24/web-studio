import type { IDatabaseAdapter } from '../types/studio';
import { DbfVfpAdapter } from './adapters/DbfVfpAdapter';
import { SqlDumpAdapter } from './adapters/SqlDumpAdapter';
import { SqliteAdapter } from './adapters/SqliteAdapter';

export interface EngineDescriptor {
  id: string;
  name: string;
  extensions: string[];
  status: 'supported' | 'read-only' | 'planned-tauri';
  note: string;
}

export const SUPPORTED_ENGINES: EngineDescriptor[] = [
  {
    id: 'sqlite-wasm',
    name: 'SQLite 3 (WASM)',
    extensions: ['sqlite', 'sqlite3', 'db'],
    status: 'supported',
    note: 'Full Read/Write + SQL + Schema + Backup'
  },
  {
    id: 'dbf-vfp',
    name: 'dBase / FoxPro / Visual FoxPro',
    extensions: ['dbf', 'fpt', 'cdx', 'dbc', 'pjx', 'scx', 'prg', 'fxp'],
    status: 'read-only',
    note: 'Paginated partial read + Arabic cp1256 + FPT Memo + CSV/JSON Export'
  },
  {
    id: 'sql-dump',
    name: 'SQL Dump Files (.sql)',
    extensions: ['sql'],
    status: 'read-only',
    note: 'Local CREATE TABLE / INSERT INTO parser + CSV/JSON Export'
  },
  {
    id: 'duckdb-wasm',
    name: 'DuckDB / Parquet',
    extensions: ['duckdb', 'parquet'],
    status: 'planned-tauri',
    note: 'Requires DuckDB-WASM or Tauri native DuckDB'
  },
  {
    id: 'access',
    name: 'Microsoft Access (MDB / ACCDB)',
    extensions: ['mdb', 'accdb'],
    status: 'planned-tauri',
    note: 'Requires native/external ODBC or mdbtools in Desktop Tauri'
  }
];

export async function detectDatabaseAdapter(
  file: File | { name: string; size: number; data: Uint8Array }
): Promise<IDatabaseAdapter | null> {
  const headerBytes =
    file instanceof File
      ? new Uint8Array(await file.slice(0, 64).arrayBuffer())
      : file.data.subarray(0, 64);

  const candidates: IDatabaseAdapter[] = [new SqliteAdapter(), new DbfVfpAdapter(), new SqlDumpAdapter()];
  for (const adapter of candidates) {
    if (adapter.detect(file.name, headerBytes)) {
      return adapter;
    }
  }
  return null;
}

export function exportRowsToCsv(columns: string[], rows: Record<string, unknown>[]): Blob {
  const escapeCell = (val: unknown) => {
    const s = val == null ? '' : String(val);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = columns.map(escapeCell).join(',');
  const lines = rows.map((r) => columns.map((c) => escapeCell(r[c])).join(','));
  // Add UTF-8 BOM so Excel opens Arabic CSV cleanly
  return new Blob(['\uFEFF' + [header, ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
}

export function exportRowsToJson(rows: Record<string, unknown>[]): Blob {
  return new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json;charset=utf-8' });
}
