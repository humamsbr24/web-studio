import { describe, expect, it } from 'vitest';
import { zipSync } from 'fflate';
import { DbfVfpAdapter, inspectVfpAuxiliaryFile } from '../src/db/adapters/DbfVfpAdapter';
import { detectDatabaseAdapter, exportRowsToCsv } from '../src/db/DatabaseRegistry';
import { safeUnzip } from '../src/io/ArchiveEngine';
import { checkZipBombRatio, classifyFile, sanitizeRelativePath } from '../src/security/SecurityLayer';

function buildSampleVfpDbf(): Uint8Array {
  // 32-byte header + 1 field (32 bytes) + 1 terminator (0x0D) = 65 bytes header
  const headerLength = 65;
  const recordLength = 11; // 1 deletion flag + 10 char field
  const buf = new Uint8Array(headerLength + recordLength * 2 + 1);
  const view = new DataView(buf.buffer);

  buf[0] = 0x30; // Visual FoxPro
  view.setUint32(4, 2, true); // 2 records
  view.setUint16(8, headerLength, true);
  view.setUint16(10, recordLength, true);
  buf[29] = 0x7e; // Windows-1256 Arabic

  // Field 1: "NAME" (C, length 10)
  const fname = new TextEncoder().encode('NAME');
  buf.set(fname, 32);
  buf[32 + 11] = 'C'.charCodeAt(0);
  buf[32 + 16] = 10;

  buf[64] = 0x0d; // Header terminator

  // Record 1: "Alice     "
  buf[headerLength] = 0x20;
  buf.set(new TextEncoder().encode('Alice     '), headerLength + 1);

  // Record 2: "Bob       "
  buf[headerLength + recordLength] = 0x20;
  buf.set(new TextEncoder().encode('Bob       '), headerLength + recordLength + 1);

  buf[headerLength + recordLength * 2] = 0x1a; // EOF
  return buf;
}

describe('SecurityLayer', () => {
  it('blocks path traversal and prototype pollution segments', () => {
    expect(() => sanitizeRelativePath('../secret.txt')).toThrow();
    expect(() => sanitizeRelativePath('a/../../b.js')).toThrow();
    expect(() => sanitizeRelativePath('__proto__/pollute.js')).toThrow();
    expect(() => sanitizeRelativePath('C:\\Windows\\system32')).toThrow();
    expect(sanitizeRelativePath('/src/app.ts')).toBe('src/app.ts');
  });

  it('detects suspicious Zip Bomb compression ratios', () => {
    expect(() => checkZipBombRatio(100, 100000)).toThrow();
    expect(() => checkZipBombRatio(1000, 2000)).not.toThrow();
  });

  it('classifies files accurately without claiming native execution in PWA', () => {
    expect(classifyFile('index.html').classification).toBe('runnable');
    expect(classifyFile('app.apk').classification).toBe('analyzable');
    expect(classifyFile('setup.exe').classification).toBe('external_app');
    expect(classifyFile('data.dbf').classification).toBe('analyzable');
  });
});

describe('ArchiveEngine', () => {
  it('packs and safely unpacks ZIP with Arabic UTF-8 filenames', () => {
    const rawZip = zipSync({
      'مجلد/مرحبا.txt': new TextEncoder().encode('السلام عليكم'),
      'index.html': new TextEncoder().encode('<h1>OK</h1>')
    });
    const unpacked = safeUnzip(rawZip);
    expect(unpacked['مجلد/مرحبا.txt']).toBe('السلام عليكم');
    expect(unpacked['index.html']).toBe('<h1>OK</h1>');
  });
});

describe('Database Adapters & Legacy Visual FoxPro', () => {
  it('detects SQLite magic header', async () => {
    const sig = new TextEncoder().encode('SQLite format 3\0');
    const adapter = await detectDatabaseAdapter({ name: 'test.db', size: sig.length, data: sig });
    expect(adapter?.id).toBe('sqlite-wasm');
  });

  it('parses binary Visual FoxPro DBF header and paginates records', async () => {
    const dbf = buildSampleVfpDbf();
    const adapter = new DbfVfpAdapter();
    const info = await adapter.inspect({ name: 'CUSTOMERS.DBF', size: dbf.length, data: dbf });
    expect(info.engineName).toBe('Visual FoxPro');
    expect(info.approxTotalRows).toBe(2);

    const page1 = await adapter.readTablePage('CUSTOMERS', 0, 1);
    expect(page1.rows).toHaveLength(1);
    expect(page1.rows[0].NAME).toBe('Alice');

    const page2 = await adapter.readTablePage('CUSTOMERS', 1, 1);
    expect(page2.rows).toHaveLength(1);
    expect(page2.rows[0].NAME).toBe('Bob');
  });

  it('identifies compiled .FXP vs readable .PRG accurately', () => {
    const fxp = inspectVfpAuxiliaryFile('MAIN.FXP', new Uint8Array([0xfe, 0xf2, 0x00, 0x01]));
    expect(fxp.kind).toContain('Compiled');
    const prg = inspectVfpAuxiliaryFile('MAIN.PRG', new TextEncoder().encode('? "Hello VFP"'));
    expect(prg.textPreview).toContain('Hello VFP');
  });

  it('exports CSV with UTF-8 BOM for Arabic compatibility', async () => {
    const blob = exportRowsToCsv(['name'], [{ name: 'أحمد' }]);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    const text = await blob.text();
    expect(text).toContain('أحمد');
  });

  it('parses .sql dump files locally without executing server commands', async () => {
    const sqlText = `
      CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT);
      INSERT INTO users (id, name) VALUES (1, 'سارة');
      INSERT INTO users (id, name) VALUES (2, 'Omar');
    `;
    const sqlBytes = new TextEncoder().encode(sqlText);
    const adapter = await detectDatabaseAdapter({ name: 'dump.sql', size: sqlBytes.length, data: sqlBytes });
    expect(adapter?.id).toBe('sql-dump');
    const info = await adapter!.inspect({ name: 'dump.sql', size: sqlBytes.length, data: sqlBytes });
    expect(info.tableCount).toBe(1);
    expect(info.approxTotalRows).toBe(2);
    const page = await adapter!.readTablePage('users', 0, 10);
    expect(page.rows[0].name).toBe('سارة');
  });
});
