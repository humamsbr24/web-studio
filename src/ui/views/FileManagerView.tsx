import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileCode,
  FilePlus,
  Folder,
  FolderPlus,
  Grid,
  List,
  Play,
  Star,
  Table2,
  Trash2,
  Upload
} from 'lucide-react';
import { formatBytes } from '../../platform/PlatformAdapter';
import { classifyFile } from '../../security/SecurityLayer';
import { tr } from '../../services/i18n';
import type { Language, ProjectMeta, ViewMode, VirtualFileEntry } from '../../types/studio';
import { useDialog } from '../components/DialogProvider';

interface FileManagerViewProps {
  lang: Language;
  project: ProjectMeta | null;
  entries: VirtualFileEntry[];
  searchQuery: string;
  onOpenFile: (entry: VirtualFileEntry) => void;
  onCreateFile: (path: string) => void;
  onCreateFolder: (path: string) => void;
  onRenameEntry: (entry: VirtualFileEntry) => void;
  onDeleteEntries: (paths: string[]) => void;
  onCopyEntry: (entry: VirtualFileEntry) => void;
  onUploadFiles: (files: FileList, targetDir: string) => void;
  onExportZip: () => void;
  onExportSingle: (entry: VirtualFileEntry) => void;
  onRunProject: () => void;
  favoriteIds?: Set<string>;
  onToggleFavoriteFile?: (entry: VirtualFileEntry) => void;
}

type SortKey = 'name' | 'size' | 'date' | 'type';

export const FileManagerView: React.FC<FileManagerViewProps> = ({
  lang,
  project,
  entries,
  searchQuery,
  onOpenFile,
  onCreateFile,
  onCreateFolder,
  onRenameEntry,
  onDeleteEntries,
  onCopyEntry,
  onUploadFiles,
  onExportZip,
  onExportSingle,
  onRunProject,
  favoriteIds,
  onToggleFavoriteFile
}) => {
  const { promptDialog, confirmDialog } = useDialog();
  const [cwd, setCwd] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [sortBy, setSortBy] = useState<SortKey>('name');
  const [filterCat, setFilterCat] = useState<string>('all');
  const [showHidden, setShowHidden] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dragOver, setDragOver] = useState(false);

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const dirMap = new Map<string, VirtualFileEntry>();
    const files: VirtualFileEntry[] = [];

    for (const e of entries) {
      const baseName = e.path.split('/').pop() || e.path;
      if (!showHidden && baseName.startsWith('.')) continue;

      if (q) {
        if (!e.isDir && e.path.toLowerCase().includes(q)) {
          files.push(e);
        }
        continue;
      }

      if (cwd && !e.path.startsWith(cwd + '/')) continue;
      const rest = cwd ? e.path.slice(cwd.length + 1) : e.path;
      if (!rest) continue;

      const slashIdx = rest.indexOf('/');
      if (slashIdx > 0) {
        const dirName = rest.slice(0, slashIdx);
        const dirPath = cwd ? `${cwd}/${dirName}` : dirName;
        if (!dirMap.has(dirPath)) {
          dirMap.set(dirPath, {
            path: dirPath,
            name: dirName,
            isDir: true,
            size: 0,
            updatedAt: e.updatedAt,
            mime: 'inode/directory',
            ext: ''
          });
        }
      } else if (e.isDir) {
        dirMap.set(e.path, e);
      } else {
        files.push(e);
      }
    }

    let combined = [...dirMap.values(), ...files];
    if (filterCat !== 'all') {
      combined = combined.filter((item) => item.isDir || classifyFile(item.name).category === filterCat);
    }

    combined.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      if (sortBy === 'size') return b.size - a.size;
      if (sortBy === 'date') return b.updatedAt - a.updatedAt;
      if (sortBy === 'type') return a.ext.localeCompare(b.ext);
      return a.name.localeCompare(b.name);
    });

    return combined;
  }, [entries, cwd, searchQuery, showHidden, filterCat, sortBy]);

  if (!project) {
    return (
      <div className="ws-card" style={{ textAlign: 'center', padding: 40 }}>
        <p style={{ color: 'var(--fg-muted)', margin: 0 }}>{tr(lang, 'noProjects')}</p>
      </div>
    );
  }

  const breadcrumbs = cwd ? cwd.split('/') : [];

  const toggleSelect = (path: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%' }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files.length) {
          onUploadFiles(e.dataTransfer.files, cwd);
        }
      }}
    >
      {/* Toolbar */}
      <div
        className="ws-card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: '10px 14px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <button
            type="button"
            className="ws-btn primary"
            onClick={async () => {
              const name = await promptDialog(tr(lang, 'fileNamePrompt'), '', 'index.html');
              if (name) onCreateFile(cwd ? `${cwd}/${name}` : name);
            }}
          >
            <FilePlus size={15} />
            {tr(lang, 'newFile')}
          </button>
          <button
            type="button"
            className="ws-btn"
            onClick={async () => {
              const name = await promptDialog(tr(lang, 'folderNamePrompt'), '', 'src');
              if (name) onCreateFolder(cwd ? `${cwd}/${name}` : name);
            }}
          >
            <FolderPlus size={15} />
            {tr(lang, 'newFolder')}
          </button>
          <label className="ws-btn" style={{ cursor: 'pointer' }}>
            <Upload size={15} />
            {tr(lang, 'importFiles')}
            <input
              type="file"
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files?.length) onUploadFiles(e.target.files, cwd);
                e.target.value = '';
              }}
            />
          </label>
          <button type="button" className="ws-btn" onClick={onExportZip}>
            <Download size={15} />
            {tr(lang, 'exportZip')}
          </button>
          <button type="button" className="ws-btn secondary" onClick={onRunProject}>
            <Play size={15} />
            {tr(lang, 'run')}
          </button>
          {selected.size > 0 && (
            <button
              type="button"
              className="ws-btn danger"
              onClick={async () => {
                const ok = await confirmDialog(tr(lang, 'confirmDelete'), `${selected.size} ${lang === 'ar' ? 'عناصر' : 'items'}`, true);
                if (ok) {
                  onDeleteEntries(Array.from(selected));
                  setSelected(new Set());
                }
              }}
            >
              <Trash2 size={15} />
              {tr(lang, 'delete')} ({selected.size})
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <select
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="ws-btn"
            aria-label="Filter"
          >
            <option value="all">{lang === 'ar' ? 'كل الأنواع' : 'All Types'}</option>
            <option value="web">Web</option>
            <option value="document">{lang === 'ar' ? 'مستندات' : 'Documents'}</option>
            <option value="database">{lang === 'ar' ? 'قواعد بيانات' : 'Databases'}</option>
            <option value="media">{lang === 'ar' ? 'وسائط' : 'Media'}</option>
            <option value="archive">{lang === 'ar' ? 'أرشيفات' : 'Archives'}</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="ws-btn"
            aria-label="Sort"
          >
            <option value="name">{lang === 'ar' ? 'الاسم' : 'Name'}</option>
            <option value="date">{lang === 'ar' ? 'التاريخ' : 'Date'}</option>
            <option value="size">{lang === 'ar' ? 'الحجم' : 'Size'}</option>
            <option value="type">{lang === 'ar' ? 'النوع' : 'Type'}</option>
          </select>

          <button
            type="button"
            className="ws-icon-btn"
            onClick={() => setShowHidden((s) => !s)}
            title={lang === 'ar' ? 'الملفات المخفية' : 'Hidden files'}
          >
            {showHidden ? <Eye size={15} /> : <EyeOff size={15} />}
          </button>

          <button
            type="button"
            className="ws-icon-btn"
            onClick={() => setViewMode('grid')}
            title={tr(lang, 'grid')}
            style={{ color: viewMode === 'grid' ? 'var(--primary)' : undefined }}
          >
            <Grid size={15} />
          </button>
          <button
            type="button"
            className="ws-icon-btn"
            onClick={() => setViewMode('list')}
            title={tr(lang, 'list')}
            style={{ color: viewMode === 'list' ? 'var(--primary)' : undefined }}
          >
            <List size={15} />
          </button>
          <button
            type="button"
            className="ws-icon-btn"
            onClick={() => setViewMode('details')}
            title={tr(lang, 'details')}
            style={{ color: viewMode === 'details' ? 'var(--primary)' : undefined }}
          >
            <Table2 size={15} />
          </button>
        </div>
      </div>

      {/* Breadcrumb */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 12px',
          borderRadius: 10,
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border)',
          fontSize: 13,
          overflowX: 'auto'
        }}
      >
        <button
          type="button"
          onClick={() => setCwd('')}
          style={{ border: 0, background: 'transparent', cursor: 'pointer', fontWeight: 700, color: 'var(--primary)' }}
        >
          {project.name}
        </button>
        {breadcrumbs.map((seg, idx) => {
          const target = breadcrumbs.slice(0, idx + 1).join('/');
          return (
            <React.Fragment key={target}>
              <ChevronRight size={14} color="var(--fg-muted)" />
              <button
                type="button"
                onClick={() => setCwd(target)}
                style={{ border: 0, background: 'transparent', cursor: 'pointer', fontWeight: 600 }}
              >
                {seg}
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* File Area */}
      <div
        className="ws-card"
        style={{
          flex: 1,
          minHeight: 260,
          overflowY: 'auto',
          borderColor: dragOver ? 'var(--primary)' : undefined,
          background: dragOver ? 'var(--primary-soft)' : undefined
        }}
      >
        {visibleItems.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--fg-muted)', fontSize: 13.5 }}>
            {lang === 'ar'
              ? 'المجلد فارغ — اسحب الملفات وأفلتها هنا أو استخدم أزرار الاستيراد'
              : 'Empty folder — drag & drop files here or use Import'}
          </div>
        ) : viewMode === 'grid' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
            {visibleItems.map((item) => (
              <div
                key={item.path}
                style={{
                  padding: 12,
                  borderRadius: 12,
                  border: `1px solid ${selected.has(item.path) ? 'var(--primary)' : 'var(--border)'}`,
                  background: 'var(--bg-elevated)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  cursor: 'pointer'
                }}
                onClick={() => (item.isDir ? setCwd(item.path) : onOpenFile(item))}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  {item.isDir ? <Folder size={24} color="var(--primary)" /> : <FileCode size={24} color="var(--secondary)" />}
                  <button
                    type="button"
                    className="ws-icon-btn"
                    style={{ width: 26, height: 26 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelect(item.path);
                    }}
                  >
                    <CheckSquare size={13} color={selected.has(item.path) ? 'var(--primary)' : 'var(--fg-muted)'} />
                  </button>
                </div>
                <div style={{ fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {item.name}
                </div>
                <div style={{ fontSize: 11, color: 'var(--fg-muted)' }}>
                  {item.isDir ? (lang === 'ar' ? 'مجلد' : 'Folder') : formatBytes(item.size)}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--fg-muted)', textAlign: 'start' }}>
                <th style={{ padding: '8px 6px', width: 32 }}></th>
                <th style={{ padding: '8px 6px', textAlign: 'start' }}>{lang === 'ar' ? 'الاسم' : 'Name'}</th>
                {viewMode === 'details' && (
                  <>
                    <th style={{ padding: '8px 6px', textAlign: 'start' }}>{lang === 'ar' ? 'النوع' : 'Type'}</th>
                    <th style={{ padding: '8px 6px', textAlign: 'start' }}>{lang === 'ar' ? 'الحجم' : 'Size'}</th>
                    <th style={{ padding: '8px 6px', textAlign: 'start' }}>{lang === 'ar' ? 'التعديل' : 'Modified'}</th>
                  </>
                )}
                <th style={{ padding: '8px 6px', textAlign: 'end' }}>{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody>
              {visibleItems.map((item) => (
                <tr key={item.path} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '8px 6px' }}>
                    <input
                      type="checkbox"
                      checked={selected.has(item.path)}
                      onChange={() => toggleSelect(item.path)}
                    />
                  </td>
                  <td style={{ padding: '8px 6px' }}>
                    <button
                      type="button"
                      onClick={() => (item.isDir ? setCwd(item.path) : onOpenFile(item))}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        border: 0,
                        background: 'transparent',
                        cursor: 'pointer',
                        fontWeight: 600,
                        padding: 0
                      }}
                    >
                      {item.isDir ? <Folder size={17} color="var(--primary)" /> : <FileCode size={17} color="var(--secondary)" />}
                      <span>{item.name}</span>
                    </button>
                  </td>
                  {viewMode === 'details' && (
                    <>
                      <td style={{ padding: '8px 6px', color: 'var(--fg-muted)' }}>
                        {item.isDir ? 'DIR' : (item.ext || 'file').toUpperCase()}
                      </td>
                      <td style={{ padding: '8px 6px', color: 'var(--fg-muted)' }}>
                        {item.isDir ? '—' : formatBytes(item.size)}
                      </td>
                      <td style={{ padding: '8px 6px', color: 'var(--fg-muted)' }}>
                        {new Date(item.updatedAt).toLocaleDateString(lang)}
                      </td>
                    </>
                  )}
                  <td style={{ padding: '8px 6px', textAlign: 'end' }}>
                    <div style={{ display: 'inline-flex', gap: 4 }}>
                      {!item.isDir && onToggleFavoriteFile && (
                        <button
                          type="button"
                          className="ws-icon-btn"
                          style={{
                            width: 30,
                            height: 30,
                            color: favoriteIds?.has(`file:${project.id}:${item.path}`) ? 'var(--warning)' : 'var(--fg-muted)'
                          }}
                          onClick={() => onToggleFavoriteFile(item)}
                          title={tr(lang, 'favorites')}
                        >
                          <Star size={13} />
                        </button>
                      )}
                      {!item.isDir && (
                        <>
                          <button type="button" className="ws-icon-btn" style={{ width: 30, height: 30 }} onClick={() => onCopyEntry(item)} title={tr(lang, 'copy')}>
                            <Copy size={13} />
                          </button>
                          <button type="button" className="ws-icon-btn" style={{ width: 30, height: 30 }} onClick={() => onExportSingle(item)} title="Export">
                            <Download size={13} />
                          </button>
                        </>
                      )}
                      <button type="button" className="ws-icon-btn" style={{ width: 30, height: 30 }} onClick={() => onRenameEntry(item)} title={tr(lang, 'rename')}>
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        className="ws-icon-btn"
                        style={{ width: 30, height: 30, color: 'var(--danger)' }}
                        onClick={async () => {
                          const ok = await confirmDialog(tr(lang, 'confirmDelete'), item.name, true);
                          if (ok) onDeleteEntries([item.path]);
                        }}
                        title={tr(lang, 'delete')}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
