import type {
  ColumnInfo,
  DatabaseCapabilities,
  DatabaseInspection,
  IDatabaseAdapter,
  QueryResult,
  TableSchema
} from '../../types/studio';

export interface DbfFieldDesc {
  name: string;
  type: string;
  length: number;
  decimals: number;
  offset: number;
}

export interface DbfHeaderInfo {
  version: number;
  versionLabel: string;
  recordCount: number;
  headerLength: number;
  recordLength: number;
  hasMemo: boolean;
  codePageId: number;
  encoding: string;
  fields: DbfFieldDesc[];
}

const VFP_VERSIONS: Record<number, string> = {
  0x02: 'FoxBASE',
  0x03: 'dBase III / FoxPro (No Memo)',
  0x30: 'Visual FoxPro',
  0x31: 'Visual FoxPro (AutoInc)',
  0x32: 'Visual FoxPro (Varchar/Varbinary)',
  0x43: 'dBase IV SQL Table',
  0x83: 'dBase III+ (With DBT Memo)',
  0x8b: 'dBase IV (With DBT Memo)',
  0xf5: 'FoxPro 2.x (With FPT Memo)',
  0xfb: 'FoxBASE'
};

const CODEPAGE_MAP: Record<number, string> = {
  0x01: 'windows-1252',
  0x02: 'ibm850',
  0x03: 'windows-1252',
  0x64: 'ibm852',
  0x65: 'ibm866',
  0xc8: 'windows-1250',
  0xc9: 'windows-1251',
  0xca: 'windows-1254',
  0xcb: 'windows-1253',
  0xcc: 'windows-1257',
  0x7e: 'windows-1256', // Arabic Windows-1256
  0x00: 'windows-1256'  // Default fallback supporting Arabic legacy DBF
};

export class DbfVfpAdapter implements IDatabaseAdapter {
  readonly id = 'dbf-vfp';
  readonly name = 'dBase / FoxPro / Visual FoxPro';
  readonly extensions = ['dbf', 'pjx', 'scx', 'dbc'];
  readonly capabilities: DatabaseCapabilities = {
    read: true,
    write: false,
    sql: false,
    streaming: true,
    partialRead: true,
    exportCsv: true,
    exportJson: true,
    note: 'Supports partial paginated reads (File.slice) without loading entire DBF into RAM. Arabic windows-1256 & UTF-8 supported.'
  };

  private fileSource: File | Uint8Array | null = null;
  private fileName = '';
  private fileSize = 0;
  private header: DbfHeaderInfo | null = null;
  private fptData: Uint8Array | null = null;
  private fptBlockSize = 64;
  private encodingOverride: string | null = null;

  setEncoding(enc: string): void {
    this.encodingOverride = enc;
  }

  attachFptMemo(fptBytes: Uint8Array): void {
    this.fptData = fptBytes;
    if (fptBytes.length >= 8) {
      const view = new DataView(fptBytes.buffer, fptBytes.byteOffset, fptBytes.byteLength);
      const bs = view.getUint16(6, false); // Big-endian block size in VFP FPT
      this.fptBlockSize = bs > 0 ? bs : 64;
    }
  }

  detect(fileName: string, headerBytes: Uint8Array): boolean {
    if (/\.(dbf|pjx|scx|dbc)$/i.test(fileName)) return true;
    const ver = headerBytes[0];
    return ver in VFP_VERSIONS;
  }

  private async readSlice(start: number, end: number): Promise<Uint8Array> {
    if (!this.fileSource) throw new Error('DBF file not open');
    if (this.fileSource instanceof File) {
      const buf = await this.fileSource.slice(start, end).arrayBuffer();
      return new Uint8Array(buf);
    }
    return this.fileSource.subarray(start, end);
  }

  async open(file: File | { name: string; size: number; data: Uint8Array }): Promise<void> {
    this.fileName = file.name;
    this.fileSize = file.size;
    this.fileSource = file instanceof File ? file : file.data;

    const headProbe = await this.readSlice(0, Math.min(4096, this.fileSize));
    if (headProbe.length < 32) throw new Error('Invalid DBF file: too small');

    const view = new DataView(headProbe.buffer, headProbe.byteOffset, headProbe.byteLength);
    const version = headProbe[0];
    const recordCount = view.getUint32(4, true);
    const headerLength = view.getUint16(8, true);
    const recordLength = view.getUint16(10, true);
    const tableFlags = headProbe[28];
    const codePageId = headProbe[29];

    const fullHead = headerLength > headProbe.length ? await this.readSlice(0, headerLength) : headProbe;
    const fields: DbfFieldDesc[] = [];
    let offset = 1; // byte 0 of each record is deletion flag (' ' or '*')

    for (let pos = 32; pos + 32 <= headerLength; pos += 32) {
      if (fullHead[pos] === 0x0d) break;
      const nameBytes = fullHead.subarray(pos, pos + 11);
      const zeroIdx = nameBytes.indexOf(0);
      const name = new TextDecoder('ascii').decode(zeroIdx >= 0 ? nameBytes.subarray(0, zeroIdx) : nameBytes).trim();
      const type = String.fromCharCode(fullHead[pos + 11]);
      const length = fullHead[pos + 16];
      const decimals = fullHead[pos + 17];
      fields.push({ name, type, length, decimals, offset });
      offset += length;
    }

    const encoding = this.encodingOverride || CODEPAGE_MAP[codePageId] || 'windows-1256';
    this.header = {
      version,
      versionLabel: VFP_VERSIONS[version] || `DBF (0x${version.toString(16)})`,
      recordCount,
      headerLength,
      recordLength,
      hasMemo: (tableFlags & 0x02) !== 0 || [0x83, 0x8b, 0xf5].includes(version),
      codePageId,
      encoding,
      fields
    };
  }

  async inspect(file: File | { name: string; size: number; data: Uint8Array }): Promise<DatabaseInspection> {
    await this.open(file);
    const h = this.header!;
    const warnings: string[] = [];
    if (h.hasMemo && !this.fptData) {
      warnings.push('Memo fields detected — attach matching .FPT file to view memo contents.');
    }
    return {
      engineId: this.id,
      engineName: h.versionLabel,
      fileName: this.fileName,
      fileSize: this.fileSize,
      tableCount: 1,
      approxTotalRows: h.recordCount,
      encoding: h.encoding,
      capabilities: this.capabilities,
      warnings
    };
  }

  async listTables(): Promise<string[]> {
    return this.fileName ? [this.fileName.replace(/\.[^.]+$/, '')] : [];
  }

  async getSchema(tableName: string): Promise<TableSchema> {
    if (!this.header) throw new Error('DBF not open');
    const columns: ColumnInfo[] = this.header.fields.map((f) => ({
      name: f.name,
      type: `${f.type}(${f.length}${f.decimals ? ',' + f.decimals : ''})`,
      length: f.length,
      decimals: f.decimals
    }));
    return {
      name: tableName,
      rowCount: this.header.recordCount,
      columns,
      indexes: [],
      foreignKeys: []
    };
  }

  private decodeText(bytes: Uint8Array): string {
    const enc = this.encodingOverride || this.header?.encoding || 'windows-1256';
    try {
      return new TextDecoder(enc).decode(bytes).replace(/\0+$/, '').trim();
    } catch {
      return new TextDecoder('utf-8').decode(bytes).replace(/\0+$/, '').trim();
    }
  }

  private readFptMemo(blockIndex: number): string {
    if (!this.fptData || blockIndex <= 0) return '';
    const start = blockIndex * this.fptBlockSize;
    if (start + 8 > this.fptData.length) return `[Memo #${blockIndex}]`;
    const view = new DataView(this.fptData.buffer, this.fptData.byteOffset + start, 8);
    const memoType = view.getUint32(0, false);
    const len = view.getUint32(4, false);
    const payload = this.fptData.subarray(start + 8, Math.min(this.fptData.length, start + 8 + len));
    if (memoType === 1) {
      return this.decodeText(payload);
    }
    return `[Binary Memo ${len} bytes]`;
  }

  async readTablePage(_tableName: string, offset: number, limit: number, search?: string): Promise<QueryResult> {
    if (!this.header) throw new Error('DBF not open');
    const t0 = performance.now();
    const { headerLength, recordLength, recordCount, fields } = this.header;
    const safeOffset = Math.max(0, Math.min(offset, recordCount));
    const countToRead = Math.min(limit, recordCount - safeOffset);

    const byteStart = headerLength + safeOffset * recordLength;
    const byteEnd = byteStart + countToRead * recordLength;
    const chunk = countToRead > 0 ? await this.readSlice(byteStart, byteEnd) : new Uint8Array(0);

    const rows: Record<string, unknown>[] = [];
    const q = search?.trim().toLowerCase();

    for (let i = 0; i < countToRead; i++) {
      const rec = chunk.subarray(i * recordLength, (i + 1) * recordLength);
      if (rec.length < recordLength) break;
      const deleted = rec[0] === 0x2a; // '*'
      const row: Record<string, unknown> = { _deleted: deleted };

      for (const f of fields) {
        const raw = rec.subarray(f.offset, f.offset + f.length);
        if (f.type === 'I' && raw.length === 4) {
          row[f.name] = new DataView(raw.buffer, raw.byteOffset, 4).getInt32(0, true);
        } else if (f.type === 'L') {
          const ch = String.fromCharCode(raw[0]).toUpperCase();
          row[f.name] = ch === 'T' || ch === 'Y' ? true : ch === 'F' || ch === 'N' ? false : null;
        } else if (f.type === 'M') {
          if (raw.length === 4) {
            const blk = new DataView(raw.buffer, raw.byteOffset, 4).getInt32(0, true);
            row[f.name] = this.fptData ? this.readFptMemo(blk) : `[Memo #${blk}]`;
          } else {
            const blk = parseInt(this.decodeText(raw), 10) || 0;
            row[f.name] = this.fptData ? this.readFptMemo(blk) : `[Memo #${blk}]`;
          }
        } else if (f.type === 'N' || f.type === 'F') {
          const s = this.decodeText(raw);
          row[f.name] = s === '' ? null : Number(s);
        } else {
          row[f.name] = this.decodeText(raw);
        }
      }

      if (q) {
        const matches = Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(q));
        if (!matches) continue;
      }
      rows.push(row);
    }

    return {
      columns: ['_deleted', ...fields.map((f) => f.name)],
      rows,
      totalRows: recordCount,
      executionMs: Math.round(performance.now() - t0)
    };
  }

  async query(): Promise<QueryResult> {
    throw new Error('Direct SQL queries are not supported on raw DBF files; use table pagination or export to SQLite.');
  }

  async close(): Promise<void> {
    this.fileSource = null;
    this.header = null;
    this.fptData = null;
  }
}

export function inspectVfpAuxiliaryFile(
  fileName: string,
  bytes: Uint8Array
): { kind: string; summary: string; textPreview?: string } {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.prg')) {
    const text = new TextDecoder('windows-1256').decode(bytes);
    return { kind: 'Visual FoxPro Source (.PRG)', summary: `${bytes.length} bytes · Readable source code`, textPreview: text };
  }
  if (lower.endsWith('.fxp')) {
    const isCompiled = bytes.length > 2 && bytes[0] === 0xfe && bytes[1] === 0xf2;
    return {
      kind: 'Compiled VFP Program (.FXP)',
      summary: isCompiled
        ? `Valid compiled VFP bytecode (${bytes.length} bytes). Not recoverable as clean source code and cannot execute in browser.`
        : `Binary compiled file (${bytes.length} bytes).`
    };
  }
  if (lower.endsWith('.cdx')) {
    return {
      kind: 'Visual FoxPro Compound Index (.CDX)',
      summary: `${bytes.length} bytes · Index file paired with DBF table.`
    };
  }
  return { kind: 'VFP Auxiliary File', summary: `${bytes.length} bytes` };
}
