import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Plus, Search, Upload } from 'lucide-react';
import { exportRowsToCsv, exportRowsToJson } from '../../db/DatabaseRegistry';
import { saveBlobToDevice } from '../../platform/PlatformAdapter';
import type { Language } from '../../types/studio';

interface SpreadsheetViewProps {
  lang: Language;
}

function parseCsv(text: string, delimiter = ','): { columns: string[]; rows: Record<string, string>[] } {
  const lines: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      lines.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      lines.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    lines.push(row);
  }
  if (!lines.length) return { columns: [], rows: [] };
  const columns = lines[0].map((c, idx) => c.trim() || `Col_${idx + 1}`);
  const rows = lines.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    columns.forEach((col, i) => {
      obj[col] = r[i] ?? '';
    });
    return obj;
  });
  return { columns, rows };
}

export const SpreadsheetView: React.FC<SpreadsheetViewProps> = ({ lang }) => {
  const [fileName, setFileName] = useState<string>('');
  const [columns, setColumns] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [search, setSearch] = useState('');
  const [encoding, setEncoding] = useState('utf-8');

  const handleOpen = async (file: File) => {
    const buf = await file.arrayBuffer();
    const text = new TextDecoder(encoding).decode(buf);
    const delimiter = file.name.toLowerCase().endsWith('.tsv') ? '\t' : ',';
    const parsed = parseCsv(text, delimiter);
    setFileName(file.name);
    setColumns(parsed.columns);
    setRows(parsed.rows);
  };

  const [scrollTop, setScrollTop] = useState(0);
  const ROW_HEIGHT = 38;
  const VIEWPORT_ROWS = 28;
  const OVERSCAN = 8;

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const mapped = rows.map((data, index) => ({ data, index }));
    if (!q) return mapped;
    return mapped.filter(({ data }) => Object.values(data).some((v) => v.toLowerCase().includes(q)));
  }, [rows, search]);

  const startIdx = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const endIdx = Math.min(filteredEntries.length, startIdx + VIEWPORT_ROWS + OVERSCAN * 2);
  const visibleEntries = filteredEntries.slice(startIdx, endIdx);
  const topSpacer = startIdx * ROW_HEIGHT;
  const bottomSpacer = Math.max(0, (filteredEntries.length - endIdx) * ROW_HEIGHT);

  const updateCell = (origRowIdx: number, col: string, val: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[origRowIdx] = { ...next[origRowIdx], [col]: val };
      return next;
    });
  };

  const addRow = () => {
    if (!columns.length) return;
    const empty: Record<string, string> = {};
    columns.forEach((c) => (empty[c] = ''));
    setRows((prev) => [...prev, empty]);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%' }}>
      <div className="ws-card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <FileSpreadsheet size={20} color="var(--primary)" />
          <div>
            <strong style={{ fontSize: 15 }}>
              {lang === 'ar' ? 'قارئ ومحرر جداول البيانات' : 'Spreadsheet Viewer & Editor'}
            </strong>
            <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>
              {fileName || (lang === 'ar' ? 'CSV / TSV مع دعم الترميز العربي' : 'CSV / TSV with Arabic encoding support')}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <select value={encoding} onChange={(e) => setEncoding(e.target.value)} className="ws-btn">
            <option value="utf-8">UTF-8</option>
            <option value="windows-1256">Arabic (Windows-1256)</option>
          </select>
          <label className="ws-btn primary" style={{ cursor: 'pointer' }}>
            <Upload size={15} />
            {lang === 'ar' ? 'فتح CSV / TSV' : 'Open CSV / TSV'}
            <input
              type="file"
              accept=".csv,.tsv,.txt"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setScrollTop(0);
                  handleOpen(f);
                }
                e.target.value = '';
              }}
            />
          </label>
          {columns.length > 0 && (
            <>
              <button type="button" className="ws-btn" onClick={addRow}>
                <Plus size={14} />
                {lang === 'ar' ? 'إضافة صف' : 'Add Row'}
              </button>
              <button
                type="button"
                className="ws-btn"
                onClick={() => saveBlobToDevice(exportRowsToCsv(columns, rows), fileName || 'sheet.csv')}
              >
                <Download size={14} /> CSV
              </button>
              <button
                type="button"
                className="ws-btn"
                onClick={() => saveBlobToDevice(exportRowsToJson(rows), 'sheet.json')}
              >
                <Download size={14} /> JSON
              </button>
            </>
          )}
        </div>
      </div>

      {columns.length > 0 && (
        <div className="ws-card" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="ws-search-box" style={{ maxWidth: 320 }}>
            <Search size={14} color="var(--fg-muted)" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setScrollTop(0);
              }}
              placeholder={lang === 'ar' ? 'بحث في الجدول...' : 'Search cells...'}
            />
          </div>

          <div
            style={{ flex: 1, overflow: 'auto' }}
            onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 2, background: 'var(--bg-elevated)' }}>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th style={{ padding: '8px 10px', color: 'var(--fg-muted)' }}>#</th>
                  {columns.map((c) => (
                    <th key={c} style={{ padding: '8px 10px', textAlign: 'start', whiteSpace: 'nowrap' }}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {topSpacer > 0 && (
                  <tr style={{ height: topSpacer }}>
                    <td colSpan={columns.length + 1} />
                  </tr>
                )}
                {visibleEntries.map(({ data: r, index: origIdx }, offset) => (
                  <tr key={origIdx} style={{ height: ROW_HEIGHT, borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '4px 10px', color: 'var(--fg-muted)' }}>{startIdx + offset + 1}</td>
                    {columns.map((c) => (
                      <td key={c} style={{ padding: 2 }}>
                        <input
                          value={r[c] ?? ''}
                          onChange={(e) => updateCell(origIdx, c, e.target.value)}
                          style={{
                            width: '100%',
                            minWidth: 100,
                            border: '1px solid transparent',
                            background: 'transparent',
                            padding: '4px 6px',
                            borderRadius: 6
                          }}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
                {bottomSpacer > 0 && (
                  <tr style={{ height: bottomSpacer }}>
                    <td colSpan={columns.length + 1} />
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>
            {filteredEntries.length} {lang === 'ar' ? 'صف (تمرير افتراضي سريع)' : 'rows (virtualized)'}
          </div>
        </div>
      )}
    </div>
  );
};
