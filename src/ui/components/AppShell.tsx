import React from 'react';
import { ArrowLeftRight, Code2, FolderOpen, Layers, Play, Search, Settings } from 'lucide-react';
import { tr } from '../../services/i18n';
import type { Language, SectionId } from '../../types/studio';
import { PWAInstallButton } from './PWAHelpers';

interface AppShellProps {
  activeSection: SectionId;
  onSelectSection: (s: SectionId) => void;
  lang: Language;
  activeProjectName?: string;
  onOpenCommandPalette: () => void;
  children: React.ReactNode;
}

const TABS: Array<{ id: SectionId; icon: React.ComponentType<{ size?: number }> }> = [
  { id: 'projects', icon: Layers },
  { id: 'files', icon: FolderOpen },
  { id: 'editor', icon: Code2 },
  { id: 'run', icon: Play },
  { id: 'convert', icon: ArrowLeftRight }
];

export const AppShell: React.FC<AppShellProps> = ({
  activeSection,
  onSelectSection,
  lang,
  activeProjectName,
  onOpenCommandPalette,
  children
}) => {
  return (
    <div className="ws-iphone-stage">
      <div className="ws-shell">
        <header className="ws-topbar">
          <div className="ws-brand-compact">
            <div className="ws-brand-logo">WS</div>
            <div className="ws-brand-meta">
              <strong>{activeProjectName || 'Web Studio'}</strong>
              <span>{tr(lang, activeSection)}</span>
            </div>
          </div>

          <div className="ws-topbar-actions">
            <PWAInstallButton lang={lang} compact />
            <button
              type="button"
              className="ws-icon-btn ghost"
              onClick={onOpenCommandPalette}
              aria-label="Search & Commands"
              title={lang === 'ar' ? 'بحث سريع' : 'Quick Search'}
            >
              <Search size={18} />
            </button>
            <button
              type="button"
              className="ws-icon-btn ghost"
              onClick={() => onSelectSection('settings')}
              aria-label={tr(lang, 'settings')}
              title={tr(lang, 'settings')}
              style={{ color: activeSection === 'settings' ? 'var(--primary)' : undefined }}
            >
              <Settings size={18} />
            </button>
          </div>
        </header>

        <main className="ws-content">{children}</main>

        <nav className="ws-bottom-nav" aria-label="iPhone Navigation">
          {TABS.map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`ws-bottom-btn ${activeSection === id ? 'active' : ''}`}
              onClick={() => onSelectSection(id)}
            >
              <Icon size={20} />
              <span>{tr(lang, id)}</span>
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
};
