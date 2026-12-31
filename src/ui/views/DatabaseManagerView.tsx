import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  FileCode2,
  Play,
  Search,
  Table as TableIcon,
  Upload
} from 'lucide-react';
import {
  SUPPORTED_ENGINES,
  detectDatabaseAdapter,
  exportRowsToCsv,
  exportRowsToJson
} from '../../db/DatabaseRegistry';
import { DbfVfpAdapter, inspectVfpAuxiliaryFile } from '../../db/adapters/DbfVfpAdapter';
import { formatBytes, saveBlobToDevice } from '../../platform/PlatformAdapter';
import type {
  DatabaseInspection,
  IDatabaseAdapter,
  Language,
  QueryResult,
  TableSchema
} from '../../types/studio';

interface DatabaseManagerViewProps {
  lang: Language;
  onRecordRecentDb?: (name: string, engine: string) => void;
}

const PAGE_SIZE = 50;

export const DatabaseManagerView: React.FC<DatabaseManagerViewProps> = ({ lang, onRecordRecentDb }) => {
  const [adapter, setAdapter] = useState<IDatabaseAdapter | null>(null);
  const [inspection, setInspection] = useState<DatabaseInspection | null>(null);
  const [tables, setTables] = useState<string[]>([]);
  const [activeTable, setActiveTable] = useState<string>('');
  const [schema, setSchema] = useState<TableSchema | null>(null);
  const [result, setResult] = useState<QueryResult | null>(null);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'data' | 'schema' | 'sql'>('data');
  const [sqlText, setSqlText] = useState('SELECT * FROM ');
  const [error, setError] = useState<string | null>(null);
  const [vfpNote, setVfpNote] = useState<{ kind: string; summary: string; textPreview?: string } | null>(null);
  const [dbfEncoding, setDbfEncoding] = useState('windows-1256');

  const loadTable = async (adp: IDatabaseAdapter, tbl: string, pageIdx = 0, q = '') => {
    setActiveTable(tbl);
    setPage(pageIdx);
    const sc = await adp.getSchema(tbl);
    setSchema(sc);
    const res = await adp.readTablePage(tbl, pageIdx * PAGE_SIZE, PAGE_SIZE, q);
    setResult(res);
    if (adp.capabilities.sql) {
      setSqlText(`SELECT * FROM "${tbl}" LIMIT 100;`);
    }
  };

  const handleOpenDbFile = async (file: File) => {
    setError(null);
    setVfpNote(null);

    if (/\.(prg|fxp|cdx)$/i.test(file.name)) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setVfpNote(inspectVfpAuxiliaryFile(file.name, bytes));
      return;
    }

    try {
      await adapter?.close();
      const detected = await detectDatabaseAdapter(file);
      if (!detected) {
        setError(
          lang === 'ar'
            ? `الصيغة غير مدعومة حالياً في المتصفح: ${file.name}`
            : `Unsupported database format in browser: ${file.name}`
        );
        return;
      }
      if (detected instanceof DbfVfpAdapter) {
        detected.setEncoding(dbfEncoding);
      }
      const info = await detected.inspect(file);
      const tbls = await detected.listTables();
      setAdapter(detected);
      setInspection(info);
      setTables(tbls);
      onRecordRecentDb?.(file.name, info.engineName);
      if (tbls.length > 0) {
        await loadTable(detected, tbls[0], 0, '');
      } else {
        setSchema(null);
        setResult(null);
      }
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleAttachFpt = async (file: File) => {
    if (!(adapter instanceof DbfVfpAdapter)) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    adapter.attachFptMemo(bytes);
    if (activeTable) {
      await loadTable(adapter, activeTable, page, search);
    }
  };

  const runSql = async () => {
    if (!adapter || !adapter.capabilities.sql) return;
    setError(null);
    try {
      const res = await adapter.query(sqlText, undefined, 200);
      setResult(res);
      setTab('data');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%' }}>
      {/* Header / Upload */}
      <div
        className="ws-card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: '12px 14px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Database size={20} color="var(--primary)" />
          <div>
            <strong style={{ fontSize: 15 }}>
              {lang === 'ar' ? 'مدير قواعد البيانات الشامل وVisual FoxPro' : 'Universal Database & VFP Manager'}
            </strong>
            <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>
              SQLite WASM · dBase / FoxPro / VFP (DBF + FPT + PRG + FXP + CDX)
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <select
            value={dbfEncoding}
            onChange={(e) => setDbfEncoding(e.target.value)}
            className="ws-btn"
            title="DBF Arabic Encoding"
          >
            <option value="windows-1256">Arabic (Windows-1256)</option>
            <option value="utf-8">UTF-8</option>
            <option value="windows-1252">Latin (Windows-1252)</option>
          </select>

          <label className="ws-btn primary" style={{ cursor: 'pointer' }}>
            <Upload size={15} />
            {lang === 'ar' ? 'فتح قاعدة بيانات' : 'Open Database'}
            <input
              type="file"
              accept=".sqlite,.sqlite3,.db,.dbf,.pjx,.scx,.dbc,.prg,.fxp,.cdx,.sql"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleOpenDbFile(f);
                e.target.value = '';
              }}
            />
          </label>

          {adapter?.backup && inspection && (
            <button
              type="button"
              className="ws-btn"
              onClick={async () => {
                const blob = await adapter.backup!();
                await saveBlobToDevice(blob, `backup-${inspection.fileName}`);
              }}
            >
              <Download size={14} />
              {lang === 'ar' ? 'نسخ احتياطي للقاعدة' : 'Backup DB'}
            </button>
          )}

          {adapter instanceof DbfVfpAdapter && (
            <label className="ws-btn secondary" style={{ cursor: 'pointer' }}>
              <FileCode2 size={15} />
              {lang === 'ar' ? 'إرفاق FPT (Memo)' : 'Attach .FPT'}
              <input
                type="file"
                accept=".fpt,.dbt"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleAttachFpt(f);
                  e.target.value = '';
                }}
              />
            </label>
          )}
        </div>
      </div>

      {error && (
        <div className="ws-card" style={{ borderColor: 'var(--danger)', color: 'var(--danger)', fontSize: 13 }}>
          {error}
        </div>
      )}

      {vfpNote && (
        <div className="ws-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <strong style={{ color: 'var(--primary)' }}>{vfpNote.kind}</strong>
          <div style={{ fontSize: 13, color: 'var(--fg-muted)' }}>{vfpNote.summary}</div>
          {vfpNote.textPreview && (
            <pre
              dir="ltr"
              className="mono"
              style={{
                maxHeight: 340,
                overflow: 'auto',
                background: 'var(--bg)',
                padding: 12,
                borderRadius: 10,
                fontSize: 12.5
              }}
            >
              {vfpNote.textPreview}
            </pre>
          )}
        </div>
      )}

      {!inspection ? (
        <div className="ws-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <strong style={{ fontSize: 14 }}>
            {lang === 'ar' ? 'مصفوفة المحركات المدعومة' : 'Supported Engine Matrix'}
          </strong>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
            {SUPPORTED_ENGINES.map((eng) => (
              <div
                key={eng.id}
                style={{
                  padding: 12,
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-elevated)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <strong style={{ fontSize: 13.5 }}>{eng.name}</strong>
                  <span className="ws-badge">{eng.status}</span>
                </div>
                <div className="mono" style={{ fontSize: 11.5, color: 'var(--primary)', marginBottom: 4 }}>
                  {eng.extensions.map((x) => `.${x}`).join(' ')}
                </div>
                <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{eng.note}</div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: 12, flex: 1, minHeight: 0 }}>
          {/* Sidebar: DB info + Tables */}
          <aside className="ws-card" style={{ display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto' }}>
            <div style={{ fontSize: 12.5, borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>{inspection.fileName}</div>
              <div style={{ color: 'var(--fg-muted)' }}>{inspection.engineName}</div>
              <div style={{ color: 'var(--fg-muted)' }}>
                {formatBytes(inspection.fileSize)} · {inspection.tableCount} {lang === 'ar' ? 'جدول' : 'tables'}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                <span className="ws-badge">Read</span>
                {inspection.capabilities.write && <span className="ws-badge">Write</span>}
                {inspection.capabilities.sql && <span className="ws-badge">SQL</span>}
                {inspection.capabilities.partialRead && <span className="ws-badge">Partial</span>}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {tables.map((tbl) => (
                <button
                  key={tbl}
                  type="button"
                  className={`ws-nav-item ${activeTable === tbl ? 'active' : ''}`}
                  onClick={() => adapter && loadTable(adapter, tbl, 0, search)}
                >
                  <TableIcon size={15} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tbl}</span>
                </button>
              ))}
            </div>
          </aside>

          {/* Main Data / Schema / SQL Area */}
          <section className="ws-card" style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0, overflow: 'hidden' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className={`ws-btn ${tab === 'data' ? 'primary' : ''}`} onClick={() => setTab('data')}>
                  {lang === 'ar' ? 'السجلات' : 'Records'}
                </button>
                <button type="button" className={`ws-btn ${tab === 'schema' ? 'primary' : ''}`} onClick={() => setTab('schema')}>
                  {lang === 'ar' ? 'البنية' : 'Schema'}
                </button>
                {adapter?.capabilities.sql && (
                  <button type="button" className={`ws-btn ${tab === 'sql' ? 'primary' : ''}`} onClick={() => setTab('sql')}>
                    SQL Editor
                  </button>
                )}
              </div>

              {result && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div className="ws-search-box" style={{ height: 34, maxWidth: 220 }}>
                    <Search size={14} color="var(--fg-muted)" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && adapter && activeTable && loadTable(adapter, activeTable, 0, search)}
                      placeholder={lang === 'ar' ? 'بحث في الجدول...' : 'Filter table...'}
                    />
                  </div>
                  <button
                    type="button"
                    className="ws-btn"
                    onClick={() => saveBlobToDevice(exportRowsToCsv(result.columns, result.rows), `${activeTable || 'export'}.csv`)}
                  >
                    <Download size={14} /> CSV
                  </button>
                  <button
                    type="button"
                    className="ws-btn"
                    onClick={() => saveBlobToDevice(exportRowsToJson(result.rows), `${activeTable || 'export'}.json`)}
                  >
                    <Download size={14} /> JSON
                  </button>
                </div>
              )}
            </div>

            {tab === 'sql' && adapter?.capabilities.sql && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <textarea
                  dir="ltr"
                  className="mono"
                  value={sqlText}
                  onChange={(e) => setSqlText(e.target.value)}
                  rows={5}
                  style={{
                    width: '100%',
                    padding: 10,
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                    background: 'var(--bg)',
                    fontSize: 13
                  }}
                />
                <div>
                  <button type="button" className="ws-btn primary" onClick={runSql}>
                    <Play size={14} />
                    {lang === 'ar' ? 'تنفيذ الاستعلام' : 'Execute SQL'}
                  </button>
                </div>
              </div>
            )}

            {tab === 'schema' && schema && (
              <div style={{ overflow: 'auto', flex: 1 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--fg-muted)' }}>
                      <th style={{ padding: 8, textAlign: 'start' }}>Column</th>
                      <th style={{ padding: 8, textAlign: 'start' }}>Type</th>
                      <th style={{ padding: 8, textAlign: 'start' }}>PK</th>
                      <th style={{ padding: 8, textAlign: 'start' }}>Nullable</th>
                    </tr>
                  </thead>
                  <tbody>
                    {schema.columns.map((c) => (
                      <tr key={c.name} style={{ borderBottom: '1px solid var(--border)' }}>
                        <td className="mono" style={{ padding: 8, fontWeight: 600 }}>{c.name}</td>
                        <td className="mono" style={{ padding: 8 }}>{c.type}</td>
                        <td style={{ padding: 8 }}>{c.primaryKey ? '✓' : '—'}</td>
                        <td style={{ padding: 8 }}>{c.nullable === false ? 'NO' : 'YES'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'data' && result && (
              <>
                <div style={{ overflow: 'auto', flex: 1 }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-elevated)' }}>
                        {result.columns.map((col) => (
                          <th key={col} className="mono" style={{ padding: '8px 10px', textAlign: 'start', whiteSpace: 'nowrap' }}>
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {result.rows.map((row, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid var(--border)' }}>
                          {result.columns.map((col) => (
                            <td
                              key={col}
                              style={{
                                padding: '7px 10px',
                                maxWidth: 260,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }}
                              title={String(row[col] ?? '')}
                            >
                              {row[col] === null || row[col] === undefined ? (
                                <span style={{ color: 'var(--fg-muted)' }}>NULL</span>
                              ) : (
                                String(row[col])
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                  <span style={{ color: 'var(--fg-muted)' }}>
                    {lang === 'ar' ? 'إجمالي السجلات:' : 'Total rows:'} {result.totalRows ?? result.rows.length} · {result.executionMs}ms
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="ws-icon-btn"
                      disabled={page === 0}
                      onClick={() => adapter && activeTable && loadTable(adapter, activeTable, page - 1, search)}
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <span style={{ padding: '6px 10px' }}>{page + 1}</span>
                    <button
                      type="button"
                      className="ws-icon-btn"
                      disabled={(page + 1) * PAGE_SIZE >= (result.totalRows ?? 0)}
                      onClick={() => adapter && activeTable && loadTable(adapter, activeTable, page + 1, search)}
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
