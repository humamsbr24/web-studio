import React, { useRef, useState } from 'react';
import {
  Clock,
  Code2,
  Download,
  FileCode2,
  FolderOpen,
  Play,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  Zap
} from 'lucide-react';
import { formatBytes } from '../../platform/PlatformAdapter';
import { getLanguageLabel } from '../../security/SecurityLayer';
import { tr } from '../../services/i18n';
import type { FavoriteItem, Language, ProjectMeta, RecentItem } from '../../types/studio';
import { useDialog } from '../components/DialogProvider';

interface DashboardViewProps {
  lang: Language;
  projects: ProjectMeta[];
  activeProjectId?: string;
  recentItems: RecentItem[];
  favorites: FavoriteItem[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onCreateProject: () => void;
  onImportZipsAndRun: (files: FileList) => Promise<void>;
  onImportFiles: () => void;
  onOpenProject: (project: ProjectMeta) => void;
  onEditProject: (project: ProjectMeta) => void;
  onRunProject: (project: ProjectMeta) => void;
  onExportProjectZip: (project: ProjectMeta) => void;
  onDeleteProject: (project: ProjectMeta) => void;
  onToggleFavoriteProject: (project: ProjectMeta) => void;
  onOpenRecent: (item: RecentItem) => void;
  onOpenFavorite: (item: FavoriteItem) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  lang,
  projects,
  activeProjectId,
  recentItems,
  favorites,
  searchQuery,
  onSearchChange,
  onCreateProject,
  onImportZipsAndRun,
  onImportFiles,
  onOpenProject,
  onEditProject,
  onRunProject,
  onExportProjectZip,
  onDeleteProject,
  onToggleFavoriteProject,
  onOpenRecent,
  onOpenFavorite
}) => {
  const { confirmDialog } = useDialog();
  const zipInputRef = useRef<HTMLInputElement | null>(null);
  const [importingZip, setImportingZip] = useState(false);

  const favIds = new Set(favorites.map((f) => f.id));
  const q = searchQuery.trim().toLowerCase();
  const filteredProjects = q ? projects.filter((p) => p.name.toLowerCase().includes(q)) : projects;
  const recentFiles = recentItems.filter((r) => r.kind === 'file');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <input
        ref={zipInputRef}
        type="file"
        accept=".zip,application/zip,application/x-zip-compressed"
        multiple
        hidden
        onChange={async (e) => {
          const files = e.target.files;
          if (!files || files.length === 0) return;
          setImportingZip(true);
          try {
            await onImportZipsAndRun(files);
          } finally {
            setImportingZip(false);
            e.target.value = '';
          }
        }}
      />

      {/* Primary Action Strip */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button
          type="button"
          className="ws-btn primary"
          style={{ width: '100%', minHeight: 48, fontSize: 14.5 }}
          disabled={importingZip}
          onClick={() => zipInputRef.current?.click()}
        >
          <Zap size={17} />
          {importingZip
            ? lang === 'ar'
              ? 'جارٍ استرداد وفك المشاريع...'
              : 'Unpacking & Loading...'
            : tr(lang, 'importZip')}
        </button>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button type="button" className="ws-btn" onClick={onCreateProject}>
            <Plus size={16} />
            {tr(lang, 'newProject')}
          </button>
          <button type="button" className="ws-btn" onClick={onImportFiles}>
            <Upload size={16} />
            {tr(lang, 'importFiles')}
          </button>
        </div>
      </section>

      {/* Search */}
      <div className="ws-search-box">
        <Search size={16} color="var(--fg-muted)" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={tr(lang, 'searchPlaceholder')}
        />
      </div>

      {/* Projects List */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingInline: 2 }}>
          <strong style={{ fontSize: 13.5, color: 'var(--fg-muted)' }}>
            {tr(lang, 'projects')} · {filteredProjects.length}
          </strong>
        </div>

        {filteredProjects.length === 0 ? (
          <div className="ws-card" style={{ textAlign: 'center', padding: 28, color: 'var(--fg-muted)', fontSize: 13.5 }}>
            {tr(lang, 'noProjects')}
          </div>
        ) : (
          <div className="ws-list-group">
            {filteredProjects.map((p) => {
              const isActive = p.id === activeProjectId;
              const isFav = favIds.has(`proj:${p.id}`);
              return (
                <div
                  key={p.id}
                  className="ws-list-row"
                  style={{
                    background: isActive ? 'var(--primary-soft)' : undefined
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onOpenProject(p)}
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
                    <FolderOpen size={18} color={isActive ? 'var(--primary)' : 'var(--secondary)'} style={{ flexShrink: 0 }} />
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: 14,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {p.name}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--fg-muted)' }}>
                        {p.fileCount} {lang === 'ar' ? 'ملف' : 'files'} · {formatBytes(p.totalBytes)}
                        {p.entryPoint ? ` · ${p.entryPoint}` : ''}
                      </div>
                    </div>
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
                    <button
                      type="button"
                      className="ws-icon-btn ghost"
                      onClick={() => onRunProject(p)}
                      title={tr(lang, 'run')}
                      style={{ color: 'var(--primary)', minWidth: 36 }}
                    >
                      <Play size={16} />
                    </button>
                    <button
                      type="button"
                      className="ws-icon-btn ghost"
                      onClick={() => onEditProject(p)}
                      title={tr(lang, 'editor')}
                      style={{ color: 'var(--secondary)', minWidth: 36 }}
                    >
                      <Code2 size={16} />
                    </button>
                    <button
                      type="button"
                      className="ws-icon-btn ghost"
                      onClick={() => onToggleFavoriteProject(p)}
                      title={tr(lang, 'favorites')}
                      style={{ color: isFav ? 'var(--warning)' : 'var(--fg-muted)', minWidth: 34 }}
                    >
                      <Star size={15} />
                    </button>
                    <button
                      type="button"
                      className="ws-icon-btn ghost"
                      onClick={() => onExportProjectZip(p)}
                      title={tr(lang, 'exportZip')}
                      style={{ color: 'var(--fg-muted)', minWidth: 34 }}
                    >
                      <Download size={15} />
                    </button>
                    <button
                      type="button"
                      className="ws-icon-btn ghost"
                      onClick={async () => {
                        const ok = await confirmDialog(tr(lang, 'confirmDelete'), p.name, true);
                        if (ok) onDeleteProject(p);
                      }}
                      title={tr(lang, 'delete')}
                      style={{ color: 'var(--danger)', minWidth: 34 }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Quick Jump: Recent Files */}
      {recentFiles.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <strong style={{ fontSize: 13.5, color: 'var(--fg-muted)', display: 'flex', alignItems: 'center', gap: 6, paddingInline: 2 }}>
            <Clock size={14} />
            {tr(lang, 'recentFiles')}
          </strong>
          <div className="ws-list-group">
            {recentFiles.slice(0, 5).map((item) => (
              <button
                key={item.id}
                type="button"
                className="ws-list-row"
                onClick={() => onOpenRecent(item)}
                style={{ width: '100%', borderLeft: 0, borderRight: 0, borderTop: 0, background: 'transparent', cursor: 'pointer', textAlign: 'start' }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <FileCode2 size={16} color="var(--secondary)" />
                  <span style={{ fontSize: 13.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.name}
                  </span>
                </span>
                <span className="ws-lang-tag">{getLanguageLabel(item.path || item.name)}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Quick Jump: Favorites */}
      {favorites.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <strong style={{ fontSize: 13.5, color: 'var(--fg-muted)', display: 'flex', alignItems: 'center', gap: 6, paddingInline: 2 }}>
            <Star size={14} color="var(--warning)" />
            {tr(lang, 'favorites')}
          </strong>
          <div className="ws-list-group">
            {favorites.slice(0, 5).map((fav) => (
              <button
                key={fav.id}
                type="button"
                className="ws-list-row"
                onClick={() => onOpenFavorite(fav)}
                style={{ width: '100%', borderLeft: 0, borderRight: 0, borderTop: 0, background: 'transparent', cursor: 'pointer', textAlign: 'start' }}
              >
                <span style={{ fontSize: 13.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {fav.name}
                </span>
                <span style={{ fontSize: 11.5, color: 'var(--fg-muted)' }}>{fav.path || fav.kind}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
