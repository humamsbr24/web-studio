import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import type {
  ColumnInfo,
  DatabaseCapabilities,
  DatabaseInspection,
  ForeignKeyInfo,
  IDatabaseAdapter,
  IndexInfo,
  QueryResult,
  TableSchema
} from '../../types/studio';

let sqlJsPromise: Promise<SqlJsStatic> | null = null;

function getSqlJs(): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    sqlJsPromise = initSqlJs({
      locateFile: (file) => `${import.meta.env.BASE_URL}wasm/${file}`
    });
  }
  return sqlJsPromise;
}

export class SqliteAdapter implements IDatabaseAdapter {
  readonly id = 'sqlite-wasm';
  readonly name = 'SQLite 3 (WASM)';
  readonly extensions = ['sqlite', 'sqlite3', 'db'];
  readonly capabilities: DatabaseCapabilities = {
    read: true,
    write: true,
    sql: true,
    streaming: false,
    partialRead: false,
    exportCsv: true,
    exportJson: true,
    note: 'In-browser SQLite WASM loads database into WASM memory; use Tauri native SQLite for multi-GB files.'
  };

  private db: Database | null = null;
  private fileName = '';
  private fileSize = 0;

  detect(fileName: string, headerBytes: Uint8Array): boolean {
    const sig = new TextDecoder('ascii').decode(headerBytes.subarray(0, 15));
    if (sig === 'SQLite format 3') return true;
    return /\.(sqlite|sqlite3)$/i.test(fileName);
  }

  async inspect(file: File | { name: string; size: number; data: Uint8Array }): Promise<DatabaseInspection> {
    await this.open(file);
    const tables = await this.listTables();
    let approxTotalRows = 0;
    for (const t of tables.slice(0, 30)) {
      try {
        const res = this.db!.exec(`SELECT COUNT(*) FROM "${t.replace(/"/g, '""')}"`);
        approxTotalRows += Number(res[0]?.values[0]?.[0] || 0);
      } catch {
        // ignore
      }
    }
    return {
      engineId: this.id,
      engineName: this.name,
      fileName: this.fileName,
      fileSize: this.fileSize,
      tableCount: tables.length,
      approxTotalRows,
      encoding: 'UTF-8',
      capabilities: this.capabilities,
      warnings:
        this.fileSize > 150 * 1024 * 1024
          ? ['Large SQLite file in browser RAM — consider Desktop Tauri mode for optimal performance.']
          : []
    };
  }

  async open(file: File | { name: string; size: number; data: Uint8Array }): Promise<void> {
    await this.close();
    const SQL = await getSqlJs();
    const bytes = file instanceof File ? new Uint8Array(await file.arrayBuffer()) : file.data;
    this.fileName = file.name;
    this.fileSize = file.size;
    this.db = new SQL.Database(bytes);
  }

  async listTables(): Promise<string[]> {
    if (!this.db) return [];
    const res = this.db.exec(
      "SELECT name FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY name"
    );
    if (!res.length) return [];
    return res[0].values.map((row) => String(row[0]));
  }

  async getSchema(tableName: string): Promise<TableSchema> {
    if (!this.db) throw new Error('Database not open');
    const safe = tableName.replace(/"/g, '""');
    const infoRes = this.db.exec(`PRAGMA table_info("${safe}")`);
    const columns: ColumnInfo[] = (infoRes[0]?.values || []).map((r) => ({
      name: String(r[1]),
      type: String(r[2] || 'BLOB'),
      nullable: Number(r[3]) === 0,
      primaryKey: Number(r[5]) > 0
    }));

    const idxRes = this.db.exec(`PRAGMA index_list("${safe}")`);
    const indexes: IndexInfo[] = [];
    for (const r of idxRes[0]?.values || []) {
      const idxName = String(r[1]);
      const colsRes = this.db.exec(`PRAGMA index_info("${idxName.replace(/"/g, '""')}")`);
      indexes.push({
        name: idxName,
        unique: Number(r[2]) === 1,
        columns: (colsRes[0]?.values || []).map((c) => String(c[2]))
      });
    }

    const fkRes = this.db.exec(`PRAGMA foreign_key_list("${safe}")`);
    const foreignKeys: ForeignKeyInfo[] = (fkRes[0]?.values || []).map((r) => ({
      table: tableName,
      refTable: String(r[2]),
      column: String(r[3]),
      refColumn: String(r[4])
    }));

    const countRes = this.db.exec(`SELECT COUNT(*) FROM "${safe}"`);
    const rowCount = Number(countRes[0]?.values[0]?.[0] || 0);

    return { name: tableName, rowCount, columns, indexes, foreignKeys };
  }

  async query(sql: string, _params?: unknown[], limit = 200): Promise<QueryResult> {
    if (!this.db) throw new Error('Database not open');
    const t0 = performance.now();
    const results = this.db.exec(sql);
    const executionMs = Math.round(performance.now() - t0);
    if (!results.length) {
      return { columns: [], rows: [], totalRows: 0, executionMs };
    }
    const first = results[0];
    const truncated = first.values.length > limit;
    const slice = truncated ? first.values.slice(0, limit) : first.values;
    const rows = slice.map((vals) => {
      const obj: Record<string, unknown> = {};
      first.columns.forEach((col, i) => {
        obj[col] = vals[i];
      });
      return obj;
    });
    return {
      columns: first.columns,
      rows,
      totalRows: first.values.length,
      executionMs,
      truncated
    };
  }

  async readTablePage(tableName: string, offset: number, limit: number, search?: string): Promise<QueryResult> {
    if (!this.db) throw new Error('Database not open');
    const safe = tableName.replace(/"/g, '""');
    const schema = await this.getSchema(tableName);
    let where = '';
    if (search && search.trim()) {
      const q = search.trim().replace(/'/g, "''");
      const likes = schema.columns.map((c) => `CAST("${c.name.replace(/"/g, '""')}" AS TEXT) LIKE '%${q}%'`);
      if (likes.length) where = `WHERE ${likes.join(' OR ')}`;
    }
    const countRes = this.db.exec(`SELECT COUNT(*) FROM "${safe}" ${where}`);
    const totalRows = Number(countRes[0]?.values[0]?.[0] || 0);
    const res = await this.query(`SELECT * FROM "${safe}" ${where} LIMIT ${limit} OFFSET ${offset}`, undefined, limit);
    return { ...res, totalRows };
  }

  async insert(tableName: string, row: Record<string, unknown>): Promise<void> {
    if (!this.db) throw new Error('Database not open');
    const cols = Object.keys(row);
    const placeholders = cols.map(() => '?').join(', ');
    const safeCols = cols.map((c) => `"${c.replace(/"/g, '""')}"`).join(', ');
    const stmt = this.db.prepare(`INSERT INTO "${tableName.replace(/"/g, '""')}" (${safeCols}) VALUES (${placeholders})`);
    stmt.run(cols.map((c) => row[c] as string | number | null | Uint8Array));
    stmt.free();
  }

  async delete(tableName: string, pkColumn: string, pkValue: unknown): Promise<void> {
    if (!this.db) throw new Error('Database not open');
    const stmt = this.db.prepare(
      `DELETE FROM "${tableName.replace(/"/g, '""')}" WHERE "${pkColumn.replace(/"/g, '""')}" = ?`
    );
    stmt.run([pkValue as string | number | null | Uint8Array]);
    stmt.free();
  }

  async backup(): Promise<Blob> {
    if (!this.db) throw new Error('Database not open');
    const exported = this.db.export();
    return new Blob([new Uint8Array(exported)], { type: 'application/vnd.sqlite3' });
  }

  async close(): Promise<void> {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}
