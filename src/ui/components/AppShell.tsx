import React, { useState } from 'react';
import {
  Archive,
  Clock,
  Code2,
  Command,
  Cpu,
  Database,
  FileSpreadsheet,
  FileText,
  Film,
  FolderOpen,
  Globe,
  LayoutDashboard,
  Menu,
  Moon,
  Play,
  Search,
  Settings,
  Star,
  Sun
} from 'lucide-react';
import type { Language, SectionId, ThemeMode } from '../../types/studio';
import { tr } from '../../services/i18n';
import { PWAInstallButton } from './PWAHelpers';

interface AppShellProps {
  activeSection: SectionId;
  onSelectSection: (s: SectionId) => void;
  lang: Language;
  onToggleLang: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  storagePercent: number;
  storageLabel: string;
  onOpenCommandPalette: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: SectionId; icon: React.ComponentType<{ size?: number }> }> = [
  { id: 'dashboard', icon: LayoutDashboard },
  { id: 'files', icon: FolderOpen },
  { id: 'runtime', icon: Play },
  { id: 'editor', icon: Code2 },
  { id: 'database', icon: Database },
  { id: 'spreadsheet', icon: FileSpreadsheet },
  { id: 'documents', icon: FileText },
  { id: 'media', icon: Film },
  { id: 'archives', icon: Archive },
  { id: 'analyzer', icon: Cpu },
  { id: 'recent', icon: Clock },
  { id: 'favorites', icon: Star },
  { id: 'settings', icon: Settings }
];

export const AppShell: React.FC<AppShellProps> = ({
  activeSection,
  onSelectSection,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  searchQuery,
  onSearchChange,
  storagePercent,
  storageLabel,
  onOpenCommandPalette,
  children
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="ws-shell">
      <aside className={`ws-sidebar ${collapsed ? 'collapsed' : ''}`}>
        <div className="ws-brand">
          <div className="ws-brand-logo">WS</div>
          {!collapsed && (
            <div className="ws-brand-text">
              <strong>Web Studio</strong>
              <span>Professional</span>
            </div>
          )}
        </div>

        <nav className="ws-nav-list" aria-label="Main Navigation">
          {NAV_ITEMS.map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`ws-nav-item ${activeSection === id ? 'active' : ''}`}
              onClick={() => onSelectSection(id)}
              title={tr(lang, id)}
            >
              <Icon size={18} />
              {!collapsed && <span>{tr(lang, id)}</span>}
            </button>
          ))}
        </nav>

        {!collapsed && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: '10px',
              background: 'var(--card)',
              border: '1px solid var(--border)',
              fontSize: '12px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ color: 'var(--fg-muted)' }}>{tr(lang, 'storageUsed')}</span>
              <strong>{storagePercent.toFixed(0)}%</strong>
            </div>
            <div style={{ height: 6, borderRadius: 99, background: 'var(--bg)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${Math.min(100, Math.max(2, storagePercent))}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, var(--primary), var(--secondary))'
                }}
              />
            </div>
            <div style={{ marginTop: 6, color: 'var(--fg-muted)', fontSize: '11px' }}>{storageLabel}</div>
          </div>
        )}
      </aside>

      <div className="ws-main">
        <header className="ws-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
            <button
              type="button"
              className="ws-icon-btn"
              onClick={() => setCollapsed((c) => !c)}
              aria-label="Toggle Sidebar"
              title="Toggle Sidebar"
            >
              <Menu size={17} />
            </button>
            <div className="ws-search-box">
              <Search size={16} color="var(--fg-muted)" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={tr(lang, 'searchPlaceholder')}
              />
            </div>
          </div>

          <div className="ws-topbar-actions">
            <PWAInstallButton lang={lang} compact />
            <button
              type="button"
              className="ws-icon-btn"
              onClick={onOpenCommandPalette}
              title={lang === 'ar' ? 'الأوامر السريعة (Ctrl+K)' : 'Command Palette (Ctrl+K)'}
            >
              <Command size={16} />
            </button>
            <button type="button" className="ws-icon-btn" onClick={onToggleLang} title={tr(lang, 'language')}>
              <Globe size={17} />
            </button>
            <button type="button" className="ws-icon-btn" onClick={onToggleTheme} title={tr(lang, 'darkMode')}>
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>

        <main className="ws-content">{children}</main>
      </div>

      {/* iPhone / Mobile Bottom Navigation */}
      <nav className="ws-bottom-nav" aria-label="Mobile Navigation">
        {(
          [
            { id: 'dashboard', icon: LayoutDashboard },
            { id: 'files', icon: FolderOpen },
            { id: 'editor', icon: Code2 },
            { id: 'runtime', icon: Play }
          ] as Array<{ id: SectionId; icon: React.ComponentType<{ size?: number }> }>
        ).map(({ id, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`ws-bottom-btn ${activeSection === id ? 'active' : ''}`}
            onClick={() => {
              setMobileMenuOpen(false);
              onSelectSection(id);
            }}
          >
            <Icon size={19} />
            <span>{tr(lang, id)}</span>
          </button>
        ))}
        <button
          type="button"
          className={`ws-bottom-btn ${mobileMenuOpen ? 'active' : ''}`}
          onClick={() => setMobileMenuOpen((o) => !o)}
        >
          <Menu size={19} />
          <span>{lang === 'ar' ? 'الأقسام' : 'More'}</span>
        </button>
      </nav>

      {mobileMenuOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.6)',
            zIndex: 50,
            display: 'flex',
            alignItems: 'flex-end'
          }}
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            style={{
              width: '100%',
              maxHeight: '72dvh',
              overflowY: 'auto',
              background: 'var(--bg-elevated)',
              borderTopLeftRadius: 18,
              borderTopRightRadius: 18,
              padding: 16,
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: 8
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {NAV_ITEMS.map(({ id, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={`ws-nav-item ${activeSection === id ? 'active' : ''}`}
                style={{ border: '1px solid var(--border)', background: 'var(--card)' }}
                onClick={() => {
                  onSelectSection(id);
                  setMobileMenuOpen(false);
                }}
              >
                <Icon size={17} />
                <span>{tr(lang, id)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
