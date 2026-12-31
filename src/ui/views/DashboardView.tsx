import React from 'react';
import {
  Archive,
  Clock,
  Code2,
  Cpu,
  Database,
  FileSpreadsheet,
  FileText,
  Film,
  FolderInput,
  FolderOpen,
  HardDrive,
  Play,
  Plus,
  ShieldCheck,
  Star,
  Upload
} from 'lucide-react';
import { formatBytes } from '../../platform/PlatformAdapter';
import { tr } from '../../services/i18n';
import type { FavoriteItem, Language, ProjectMeta, RecentItem, SectionId, StorageStats } from '../../types/studio';

interface DashboardViewProps {
  lang: Language;
  projects: ProjectMeta[];
  recentItems: RecentItem[];
  favorites: FavoriteItem[];
  storageStats: StorageStats | null;
  searchQuery: string;
  onCreateProject: () => void;
  onImportFiles: () => void;
  onOpenLocalFolder: () => void;
  onOpenDatabase: () => void;
  onOpenProject: (project: ProjectMeta) => void;
  onRunProject: (project: ProjectMeta) => void;
  onToggleFavoriteProject: (project: ProjectMeta) => void;
  onOpenRecent: (item: RecentItem) => void;
  onOpenFavorite: (item: FavoriteItem) => void;
  onNavigate: (section: SectionId) => void;
}

const SECTION_SHORTCUTS: Array<{ id: SectionId; icon: React.ComponentType<{ size?: number }>; color: string }> = [
  { id: 'files', icon: FolderOpen, color: '#14B8A6' },
  { id: 'runtime', icon: Play, color: '#22C55E' },
  { id: 'editor', icon: Code2, color: '#3B82F6' },
  { id: 'database', icon: Database, color: '#8B5CF6' },
  { id: 'spreadsheet', icon: FileSpreadsheet, color: '#10B981' },
  { id: 'documents', icon: FileText, color: '#F59E0B' },
  { id: 'media', icon: Film, color: '#EC4899' },
  { id: 'archives', icon: Archive, color: '#6366F1' },
  { id: 'analyzer', icon: Cpu, color: '#06B6D4' }
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  lang,
  projects,
  recentItems,
  favorites,
  storageStats,
  searchQuery,
  onCreateProject,
  onImportFiles,
  onOpenLocalFolder,
  onOpenDatabase,
  onOpenProject,
  onRunProject,
  onToggleFavoriteProject,
  onOpenRecent,
  onOpenFavorite,
  onNavigate
}) => {
  const favIds = new Set(favorites.map((f) => f.id));
  const q = searchQuery.trim().toLowerCase();
  const filteredProjects = q ? projects.filter((p) => p.name.toLowerCase().includes(q)) : projects;
  const recentDatabases = recentItems.filter((r) => r.kind === 'database');
  const recentFiles = recentItems.filter((r) => r.kind === 'file');

  const usagePct =
    storageStats && storageStats.quotaBytes > 0
      ? (storageStats.usageBytes / storageStats.quotaBytes) * 100
      : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 1360, margin: '0 auto' }}>
      {/* Hero / Identity */}
      <section
        className="ws-card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          background: 'linear-gradient(135deg, rgba(20,184,166,0.12), rgba(59,130,246,0.08))'
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Web Studio Professional</h1>
            <span className="ws-badge">
              <ShieldCheck size={14} />
              {tr(lang, 'localOnlyBadge')}
            </span>
          </div>
          <p style={{ margin: 0, color: 'var(--fg-muted)', fontSize: 13.5 }}>{tr(lang, 'appSubtitle')}</p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="ws-btn primary" onClick={onCreateProject}>
            <Plus size={16} />
            {tr(lang, 'newProject')}
          </button>
          <button type="button" className="ws-btn" onClick={onImportFiles}>
            <Upload size={16} />
            {tr(lang, 'importFiles')}
          </button>
          <button type="button" className="ws-btn" onClick={onOpenLocalFolder}>
            <FolderInput size={16} />
            {tr(lang, 'openFolder')}
          </button>
          <button type="button" className="ws-btn secondary" onClick={onOpenDatabase}>
            <Database size={16} />
            {tr(lang, 'openDatabase')}
          </button>
        </div>
      </section>

      {/* Main Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 16
        }}
      >
        {/* Recent Projects */}
        <section className="ws-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 15 }}>{tr(lang, 'recentProjects')}</strong>
            <span style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{filteredProjects.length}</span>
          </div>
          {filteredProjects.length === 0 ? (
            <div style={{ color: 'var(--fg-muted)', fontSize: 13, padding: '12px 0' }}>{tr(lang, 'noProjects')}</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {filteredProjects.slice(0, 5).map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border)'
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onOpenProject(p)}
                    style={{
                      flex: 1,
                      border: 0,
                      background: 'transparent',
                      textAlign: 'start',
                      cursor: 'pointer',
                      padding: 0,
                      minWidth: 0
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.name}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--fg-muted)' }}>
                      {p.fileCount} {lang === 'ar' ? 'ملف' : 'files'} · {formatBytes(p.totalBytes)} · {p.storageBackend.toUpperCase()}
                    </div>
                  </button>
                  <button
                    type="button"
                    className="ws-icon-btn"
                    onClick={() => onToggleFavoriteProject(p)}
                    title={tr(lang, 'favorites')}
                    style={{ color: favIds.has(`proj:${p.id}`) ? 'var(--warning)' : 'var(--fg-muted)' }}
                  >
                    <Star size={15} />
                  </button>
                  <button
                    type="button"
                    className="ws-icon-btn"
                    onClick={() => onRunProject(p)}
                    title={tr(lang, 'run')}
                    style={{ color: 'var(--primary)' }}
                  >
                    <Play size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Storage & Engine Capabilities */}
        <section className="ws-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 15, display: 'flex', alignItems: 'center', gap: 8 }}>
              <HardDrive size={16} color="var(--primary)" />
              {tr(lang, 'storageUsed')}
            </strong>
            <span className="ws-badge">{storageStats?.platform.toUpperCase() || 'PWA'}</span>
          </div>

          <div style={{ fontSize: 22, fontWeight: 700 }}>
            {storageStats ? formatBytes(storageStats.usageBytes) : '—'}
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--fg-muted)', marginInlineStart: 6 }}>
              / {storageStats && storageStats.quotaBytes > 0 ? formatBytes(storageStats.quotaBytes) : '—'}
            </span>
          </div>

          <div style={{ height: 8, borderRadius: 99, background: 'var(--bg)', overflow: 'hidden' }}>
            <div
              style={{
                width: `${Math.min(100, Math.max(2, usagePct))}%`,
                height: '100%',
                background: 'linear-gradient(90deg, var(--primary), var(--secondary))'
              }}
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: 12, color: 'var(--fg-muted)' }}>
            <span>OPFS: {storageStats?.opfsAvailable ? '✓' : '✗'}</span>
            <span>·</span>
            <span>FS Access: {storageStats?.fsAccessAvailable ? '✓' : '✗'}</span>
            <span>·</span>
            <span>{storageStats?.persisted ? tr(lang, 'persisted') : tr(lang, 'notPersisted')}</span>
          </div>
        </section>

        {/* Recent Files & Databases */}
        <section className="ws-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 15, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Clock size={16} color="var(--secondary)" />
              {tr(lang, 'recentFiles')} & {tr(lang, 'recentDatabases')}
            </strong>
          </div>
          {recentFiles.length === 0 && recentDatabases.length === 0 ? (
            <div style={{ color: 'var(--fg-muted)', fontSize: 13, padding: '12px 0' }}>{tr(lang, 'noRecent')}</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {[...recentDatabases, ...recentFiles].slice(0, 5).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenRecent(item)}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    background: 'var(--bg-elevated)',
                    fontSize: 13,
                    cursor: 'pointer',
                    textAlign: 'start'
                  }}
                >
                  <span>{item.name}</span>
                  <span style={{ fontSize: 11, color: 'var(--fg-muted)' }}>{item.kind}</span>
                </button>
              ))}
            </div>
          )}

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
            <strong style={{ fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <Star size={14} color="var(--warning)" />
              {tr(lang, 'favorites')} ({favorites.length})
            </strong>
            {favorites.length === 0 ? (
              <div style={{ color: 'var(--fg-muted)', fontSize: 12.5 }}>{tr(lang, 'noFavorites')}</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {favorites.slice(0, 4).map((fav) => (
                  <button
                    key={fav.id}
                    type="button"
                    onClick={() => onOpenFavorite(fav)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '6px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                      background: 'var(--bg-elevated)',
                      fontSize: 12.5,
                      cursor: 'pointer',
                      textAlign: 'start'
                    }}
                  >
                    <span>{fav.name}</span>
                    <span style={{ fontSize: 11, color: 'var(--fg-muted)' }}>{fav.kind}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Section Shortcuts */}
      <section className="ws-card">
        <strong style={{ fontSize: 15, display: 'block', marginBottom: 12 }}>
          {lang === 'ar' ? 'الأقسام والأدوات' : 'Workspace Modules'}
        </strong>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
            gap: 10
          }}
        >
          {SECTION_SHORTCUTS.map(({ id, icon: Icon, color }) => (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '12px',
                borderRadius: 12,
                border: '1px solid var(--border)',
                background: 'var(--bg-elevated)',
                cursor: 'pointer',
                textAlign: 'start'
              }}
            >
              <span
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 9,
                  background: `${color}22`,
                  color,
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0
                }}
              >
                <Icon size={18} />
              </span>
              <span style={{ fontWeight: 600, fontSize: 13 }}>{tr(lang, id)}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
