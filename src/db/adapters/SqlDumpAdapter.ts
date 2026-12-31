import type {
  ColumnInfo,
  DatabaseCapabilities,
  DatabaseInspection,
  IDatabaseAdapter,
  QueryResult,
  TableSchema
} from '../../types/studio';

interface ParsedTable {
  name: string;
  columns: ColumnInfo[];
  rows: Record<string, unknown>[];
}

export class SqlDumpAdapter implements IDatabaseAdapter {
  readonly id = 'sql-dump';
  readonly name = 'SQL Dump File (.sql)';
  readonly extensions = ['sql'];
  readonly capabilities: DatabaseCapabilities = {
    read: true,
    write: false,
    sql: false,
    streaming: true,
    partialRead: false,
    exportCsv: true,
    exportJson: true,
    note: 'Parses CREATE TABLE and INSERT INTO statements locally without executing untrusted server commands.'
  };

  private fileName = '';
  private fileSize = 0;
  private tables = new Map<string, ParsedTable>();

  detect(fileName: string): boolean {
    return /\.sql$/i.test(fileName);
  }

  async open(file: File | { name: string; size: number; data: Uint8Array }): Promise<void> {
    this.fileName = file.name;
    this.fileSize = file.size;
    this.tables.clear();

    const text =
      file instanceof File ? await file.text() : new TextDecoder('utf-8').decode(file.data);

    // Parse CREATE TABLE blocks
    const createRe = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"\[]?(\w+)[`"\]]?\s*\(([\s\S]*?)\)\s*;/gi;
    for (const m of text.matchAll(createRe)) {
      const tableName = m[1];
      const body = m[2];
      const columns: ColumnInfo[] = [];
      for (const line of body.split(',')) {
        const trimmed = line.trim();
        if (!trimmed || /^(PRIMARY|FOREIGN|UNIQUE|KEY|CONSTRAINT|INDEX)\b/i.test(trimmed)) continue;
        const parts = trimmed.split(/\s+/);
        const colName = parts[0].replace(/[`"\[\]]/g, '');
        const colType = parts[1] || 'TEXT';
        columns.push({ name: colName, type: colType });
      }
      this.tables.set(tableName, { name: tableName, columns, rows: [] });
    }

    // Parse simple INSERT INTO table (cols) VALUES (...);
    const insertRe =
      /INSERT\s+INTO\s+[`"\[]?(\w+)[`"\]]?\s*(?:\(([^)]+)\))?\s*VALUES\s*\(([^;]+)\)\s*;/gi;
    for (const m of text.matchAll(insertRe)) {
      const tableName = m[1];
      let tbl = this.tables.get(tableName);
      if (!tbl) {
        tbl = { name: tableName, columns: [], rows: [] };
        this.tables.set(tableName, tbl);
      }
      const colNames = m[2]
        ? m[2].split(',').map((c) => c.trim().replace(/[`"\[\]]/g, ''))
        : tbl.columns.map((c) => c.name);
      const rawVals = m[3].split(',').map((v) => v.trim().replace(/^['"]|['"]$/g, ''));

      if (!tbl.columns.length && colNames.length) {
        tbl.columns = colNames.map((n) => ({ name: n, type: 'TEXT' }));
      }
      const row: Record<string, unknown> = {};
      rawVals.forEach((val, idx) => {
        const key = colNames[idx] || `col_${idx + 1}`;
        row[key] = val === 'NULL' ? null : val;
        if (!tbl!.columns.some((c) => c.name === key)) {
          tbl!.columns.push({ name: key, type: 'TEXT' });
        }
      });
      tbl.rows.push(row);
    }
  }

  async inspect(file: File | { name: string; size: number; data: Uint8Array }): Promise<DatabaseInspection> {
    await this.open(file);
    let approxTotalRows = 0;
    for (const t of this.tables.values()) approxTotalRows += t.rows.length;
    return {
      engineId: this.id,
      engineName: this.name,
      fileName: this.fileName,
      fileSize: this.fileSize,
      tableCount: this.tables.size,
      approxTotalRows,
      encoding: 'UTF-8',
      capabilities: this.capabilities,
      warnings: this.tables.size === 0 ? ['No CREATE TABLE or INSERT INTO statements found.'] : []
    };
  }

  async listTables(): Promise<string[]> {
    return Array.from(this.tables.keys());
  }

  async getSchema(tableName: string): Promise<TableSchema> {
    const tbl = this.tables.get(tableName);
    if (!tbl) throw new Error(`Table not found: ${tableName}`);
    return {
      name: tbl.name,
      rowCount: tbl.rows.length,
      columns: tbl.columns,
      indexes: [],
      foreignKeys: []
    };
  }

  async readTablePage(tableName: string, offset: number, limit: number, search?: string): Promise<QueryResult> {
    const tbl = this.tables.get(tableName);
    if (!tbl) throw new Error(`Table not found: ${tableName}`);
    const q = search?.trim().toLowerCase();
    const filtered = q
      ? tbl.rows.filter((r) => Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q)))
      : tbl.rows;
    const slice = filtered.slice(offset, offset + limit);
    return {
      columns: tbl.columns.map((c) => c.name),
      rows: slice,
      totalRows: filtered.length,
      executionMs: 1
    };
  }

  async query(): Promise<QueryResult> {
    throw new Error('SQL execution is not active on raw .sql dump files; browse parsed tables or export CSV/JSON.');
  }

  async close(): Promise<void> {
    this.tables.clear();
  }
}
