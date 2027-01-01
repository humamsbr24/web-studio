import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileCode,
  FilePlus,
  Folder,
  FolderPlus,
  Play,
  Star,
  Trash2,
  Upload
} from 'lucide-react';
import { formatBytes } from '../../platform/PlatformAdapter';
import { getLanguageLabel } from '../../security/SecurityLayer';
import { tr } from '../../services/i18n';
import type { Language, ProjectMeta, VirtualFileEntry } from '../../types/studio';
import { useDialog } from '../components/DialogProvider';

interface FileManagerViewProps {
  lang: Language;
  project: ProjectMeta | null;
  entries: VirtualFileEntry[];
  searchQuery: string;
  onOpenFile: (entry: VirtualFileEntry) => void;
  onRunEntry: (entry: VirtualFileEntry) => void;
  onCreateFile: (path: string) => void;
  onCreateFolder: (path: string) => void;
  onRenameEntry: (entry: VirtualFileEntry) => void;
  onDeleteEntries: (paths: string[]) => void;
  onUploadFiles: (files: FileList, targetDir: string) => void;
  onExportZip: () => void;
  onRunProject: () => void;
  favoriteIds?: Set<string>;
  onToggleFavoriteFile?: (entry: VirtualFileEntry) => void;
}

export const FileManagerView: React.FC<FileManagerViewProps> = ({
  lang,
  project,
  entries,
  searchQuery,
  onOpenFile,
  onRunEntry,
  onCreateFile,
  onCreateFolder,
  onRenameEntry,
  onDeleteEntries,
  onUploadFiles,
  onExportZip,
  onRunProject,
  favoriteIds,
  onToggleFavoriteFile
}) => {
  const { promptDialog, confirmDialog } = useDialog();
  const [cwd, setCwd] = useState('');
  const [showHidden, setShowHidden] = useState(false);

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

    const combined = [...dirMap.values(), ...files];
    combined.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    return combined;
  }, [entries, cwd, searchQuery, showHidden]);

  if (!project) {
    return (
      <div className="ws-card" style={{ textAlign: 'center', padding: 32, color: 'var(--fg-muted)' }}>
        {tr(lang, 'noProjects')}
      </div>
    );
  }

  const breadcrumbs = cwd ? cwd.split('/') : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Touch Action Row */}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
        <button
          type="button"
          className="ws-btn primary sm"
          style={{ flexShrink: 0 }}
          onClick={async () => {
            const name = await promptDialog(tr(lang, 'fileNamePrompt'), '', 'app.ts');
            if (name) onCreateFile(cwd ? `${cwd}/${name}` : name);
          }}
        >
          <FilePlus size={15} />
          {tr(lang, 'newFile')}
        </button>

        <button
          type="button"
          className="ws-btn sm"
          style={{ flexShrink: 0 }}
          onClick={async () => {
            const name = await promptDialog(tr(lang, 'folderNamePrompt'), '', 'src');
            if (name) onCreateFolder(cwd ? `${cwd}/${name}` : name);
          }}
        >
          <FolderPlus size={15} />
          {tr(lang, 'newFolder')}
        </button>

        <label className="ws-btn sm" style={{ flexShrink: 0, cursor: 'pointer' }}>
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

        <button type="button" className="ws-btn secondary sm" style={{ flexShrink: 0 }} onClick={onRunProject}>
          <Play size={15} />
          {tr(lang, 'run')}
        </button>

        <button type="button" className="ws-btn sm" style={{ flexShrink: 0 }} onClick={onExportZip}>
          <Download size={15} />
          ZIP
        </button>

        <button
          type="button"
          className="ws-icon-btn"
          style={{ minWidth: 36, minHeight: 36, flexShrink: 0 }}
          onClick={() => setShowHidden((s) => !s)}
          title={lang === 'ar' ? 'الملفات المخفية' : 'Hidden files'}
        >
          {showHidden ? <Eye size={15} /> : <EyeOff size={15} />}
        </button>
      </div>

      {/* Breadcrumbs */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '8px 10px',
          borderRadius: 10,
          background: 'var(--card)',
          border: '1px solid var(--border)',
          fontSize: 12.5,
          overflowX: 'auto'
        }}
      >
        <button
          type="button"
          onClick={() => setCwd('')}
          style={{ border: 0, background: 'transparent', cursor: 'pointer', fontWeight: 700, color: 'var(--primary)', whiteSpace: 'nowrap' }}
        >
          {project.name}
        </button>
        {breadcrumbs.map((seg, idx) => {
          const target = breadcrumbs.slice(0, idx + 1).join('/');
          return (
            <React.Fragment key={target}>
              <ChevronRight size={13} color="var(--fg-muted)" style={{ flexShrink: 0 }} />
              <button
                type="button"
                onClick={() => setCwd(target)}
                style={{ border: 0, background: 'transparent', cursor: 'pointer', fontWeight: 600, whiteSpace: 'nowrap' }}
              >
                {seg}
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* Touch List */}
      {visibleItems.length === 0 ? (
        <div className="ws-card" style={{ textAlign: 'center', padding: 32, color: 'var(--fg-muted)', fontSize: 13 }}>
          {lang === 'ar' ? 'المجلد فارغ — أضف ملفاً أو استورد ملفات' : 'Empty folder — add a file or import files'}
        </div>
      ) : (
        <div className="ws-list-group">
          {visibleItems.map((item) => {
            const isRunnable = !item.isDir && /\.(html?|tsx|ts|jsx|js|mjs|svg|md|markdown|json)$/i.test(item.name);
            const isFav = favoriteIds?.has(`file:${project.id}:${item.path}`);
            return (
              <div key={item.path} className="ws-list-row">
                <button
                  type="button"
                  onClick={() => (item.isDir ? setCwd(item.path) : onOpenFile(item))}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    border: 0,
                    background: 'transparent',
                    textAlign: 'start',
                    cursor: 'pointer',
                    padding: '4px 0',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10
                  }}
                >
                  {item.isDir ? (
                    <Folder size={18} color="var(--primary)" style={{ flexShrink: 0 }} />
                  ) : (
                    <FileCode size={18} color="var(--secondary)" style={{ flexShrink: 0 }} />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: 13.5,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {item.name}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--fg-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      {item.isDir ? (
                        <span>{lang === 'ar' ? 'مجلد' : 'Folder'}</span>
                      ) : (
                        <>
                          <span className="ws-lang-tag">{getLanguageLabel(item.path)}</span>
                          <span>{formatBytes(item.size)}</span>
                        </>
                      )}
                    </div>
                  </div>
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
                  {isRunnable && (
                    <button
                      type="button"
                      className="ws-icon-btn ghost"
                      style={{ color: 'var(--primary)' }}
                      onClick={() => onRunEntry(item)}
                      title={tr(lang, 'run')}
                    >
                      <Play size={15} />
                    </button>
                  )}
                  {!item.isDir && onToggleFavoriteFile && (
                    <button
                      type="button"
                      className="ws-icon-btn ghost"
                      style={{ color: isFav ? 'var(--warning)' : 'var(--fg-muted)' }}
                      onClick={() => onToggleFavoriteFile(item)}
                      title={tr(lang, 'favorites')}
                    >
                      <Star size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="ws-icon-btn ghost"
                    style={{ color: 'var(--fg-muted)' }}
                    onClick={() => onRenameEntry(item)}
                    title={tr(lang, 'rename')}
                  >
                    <Edit3 size={15} />
                  </button>
                  <button
                    type="button"
                    className="ws-icon-btn ghost"
                    style={{ color: 'var(--danger)' }}
                    onClick={async () => {
                      const ok = await confirmDialog(tr(lang, 'confirmDelete'), item.name, true);
                      if (ok) onDeleteEntries([item.path]);
                    }}
                    title={tr(lang, 'delete')}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
