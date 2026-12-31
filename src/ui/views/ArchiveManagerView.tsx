import React, { useState } from 'react';
import { Archive, Download, FolderPlus, ShieldCheck, Upload } from 'lucide-react';
import { buildZipBlob, safeUnzip } from '../../io/ArchiveEngine';
import { formatBytes, saveBlobToDevice } from '../../platform/PlatformAdapter';
import type { Language } from '../../types/studio';

interface ArchiveManagerViewProps {
  lang: Language;
  onImportAsProject: (name: string, files: Record<string, Uint8Array | string>) => void;
}

export const ArchiveManagerView: React.FC<ArchiveManagerViewProps> = ({ lang, onImportAsProject }) => {
  const [archiveName, setArchiveName] = useState('');
  const [entries, setEntries] = useState<Record<string, Uint8Array | string> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleOpenArchive = async (file: File) => {
    setError(null);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const unpacked = safeUnzip(buf);
      setArchiveName(file.name);
      setEntries(unpacked);
    } catch (err) {
      setError((err as Error).message);
      setEntries(null);
    }
  };

  const handleCreateZip = async (files: FileList) => {
    const map: Record<string, Uint8Array> = {};
    for (const f of Array.from(files)) {
      map[f.name] = new Uint8Array(await f.arrayBuffer());
    }
    const blob = buildZipBlob(map);
    await saveBlobToDevice(blob, 'archive.zip');
  };

  const entryList = entries ? Object.entries(entries) : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%' }}>
      <div className="ws-card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Archive size={20} color="var(--primary)" />
          <div>
            <strong style={{ fontSize: 15 }}>{lang === 'ar' ? 'مدير الملفات المضغوطة' : 'Archive Manager'}</strong>
            <div style={{ fontSize: 12, color: 'var(--fg-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={13} color="var(--primary)" />
              {lang === 'ar' ? 'فحص Zip Slip وZip Bomb وحفظ الأسماء العربية' : 'Zip Slip & Zip Bomb protection + Arabic UTF-8'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <label className="ws-btn primary" style={{ cursor: 'pointer' }}>
            <Upload size={15} />
            {lang === 'ar' ? 'فتح أرشيف ZIP' : 'Open ZIP Archive'}
            <input
              type="file"
              accept=".zip"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleOpenArchive(f);
                e.target.value = '';
              }}
            />
          </label>
          <label className="ws-btn" style={{ cursor: 'pointer' }}>
            <Archive size={15} />
            {lang === 'ar' ? 'ضغط ملفات إلى ZIP' : 'Create ZIP'}
            <input
              type="file"
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files?.length) handleCreateZip(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
          {entries && (
            <button
              type="button"
              className="ws-btn secondary"
              onClick={() => onImportAsProject(archiveName.replace(/\.zip$/i, '') || 'Archive Project', entries)}
            >
              <FolderPlus size={15} />
              {lang === 'ar' ? 'استيراد كمشروع' : 'Import as Project'}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="ws-card" style={{ borderColor: 'var(--danger)', color: 'var(--danger)', fontSize: 13 }}>
          {error}
        </div>
      )}

      <div className="ws-card" style={{ flex: 1, overflow: 'auto', minHeight: 260 }}>
        {!entries ? (
          <div style={{ textAlign: 'center', color: 'var(--fg-muted)', padding: 40, fontSize: 13.5 }}>
            {lang === 'ar'
              ? 'افتح ملف ZIP لاستعراض محتوياته واستخراج الملفات بأمان، أو اضغط ملفاتك في أرشيف جديد.'
              : 'Open a ZIP archive to inspect and extract safely, or compress files into a new ZIP.'}
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--fg-muted)' }}>
                <th style={{ padding: 8, textAlign: 'start' }}>{lang === 'ar' ? 'المسار' : 'Path'}</th>
                <th style={{ padding: 8, textAlign: 'start' }}>{lang === 'ar' ? 'الحجم' : 'Size'}</th>
                <th style={{ padding: 8, textAlign: 'end' }}>{lang === 'ar' ? 'استخراج' : 'Extract'}</th>
              </tr>
            </thead>
            <tbody>
              {entryList.map(([path, val]) => {
                const size = typeof val === 'string' ? new TextEncoder().encode(val).length : val.length;
                return (
                  <tr key={path} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td className="mono" style={{ padding: 8 }}>{path}</td>
                    <td style={{ padding: 8, color: 'var(--fg-muted)' }}>{formatBytes(size)}</td>
                    <td style={{ padding: 8, textAlign: 'end' }}>
                      <button
                        type="button"
                        className="ws-icon-btn"
                        style={{ width: 30, height: 30 }}
                        onClick={() => {
                          const blob =
                            typeof val === 'string'
                              ? new Blob([val], { type: 'text/plain;charset=utf-8' })
                              : new Blob([new Uint8Array(val)]);
                          saveBlobToDevice(blob, path.split('/').pop() || 'file');
                        }}
                      >
                        <Download size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
