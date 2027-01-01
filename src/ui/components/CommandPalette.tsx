import React, { useEffect, useMemo, useState } from 'react';
import {
  Command,
  FileCode,
  FolderOpen,
  Globe,
  Moon,
  Plus,
  Search,
  Upload,
  X
} from 'lucide-react';
import { tr } from '../../services/i18n';
import type { Language, ProjectMeta, SectionId, VirtualFileEntry } from '../../types/studio';

interface CommandAction {
  id: string;
  label: string;
  hint?: string;
  group: string;
  icon: React.ComponentType<{ size?: number }>;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  projects: ProjectMeta[];
  entries: VirtualFileEntry[];
  onNavigate: (s: SectionId) => void;
  onOpenProject: (p: ProjectMeta) => void;
  onOpenFile: (path: string) => void;
  onCreateProject: () => void;
  onImportFiles: () => void;
  onToggleTheme: () => void;
  onToggleLang: () => void;
}

const SECTION_IDS: SectionId[] = ['projects', 'files', 'editor', 'run', 'convert', 'settings'];

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  lang,
  projects,
  entries,
  onNavigate,
  onOpenProject,
  onOpenFile,
  onCreateProject,
  onImportFiles,
  onToggleTheme,
  onToggleLang
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const actions = useMemo<CommandAction[]>(() => {
    const quickLabel = lang === 'ar' ? 'أوامر' : 'Actions';
    const navLabel = lang === 'ar' ? 'التنقل' : 'Tabs';
    const projLabel = lang === 'ar' ? 'المشاريع' : 'Projects';
    const fileLabel = lang === 'ar' ? 'الملفات' : 'Files';

    const list: CommandAction[] = [
      { id: 'act-new', label: tr(lang, 'newProject'), group: quickLabel, icon: Plus, onSelect: onCreateProject },
      { id: 'act-imp', label: tr(lang, 'importFiles'), group: quickLabel, icon: Upload, onSelect: onImportFiles },
      {
        id: 'act-theme',
        label: `${tr(lang, 'darkMode')} / ${tr(lang, 'lightMode')}`,
        group: quickLabel,
        icon: Moon,
        onSelect: onToggleTheme
      },
      { id: 'act-lang', label: tr(lang, 'language'), group: quickLabel, icon: Globe, onSelect: onToggleLang }
    ];

    for (const s of SECTION_IDS) {
      list.push({
        id: `nav-${s}`,
        label: tr(lang, s),
        hint: s,
        group: navLabel,
        icon: Command,
        onSelect: () => onNavigate(s)
      });
    }

    for (const p of projects.slice(0, 20)) {
      list.push({
        id: `proj-${p.id}`,
        label: p.name,
        hint: `${p.fileCount}`,
        group: projLabel,
        icon: FolderOpen,
        onSelect: () => onOpenProject(p)
      });
    }

    for (const e of entries.filter((x) => !x.isDir).slice(0, 40)) {
      list.push({
        id: `file-${e.path}`,
        label: e.name,
        hint: e.path,
        group: fileLabel,
        icon: FileCode,
        onSelect: () => onOpenFile(e.path)
      });
    }

    const q = query.trim().toLowerCase();
    if (!q) return list.slice(0, 20);
    return list.filter(
      (a) => a.label.toLowerCase().includes(q) || (a.hint && a.hint.toLowerCase().includes(q))
    );
  }, [
    lang,
    projects,
    entries,
    query,
    onNavigate,
    onOpenProject,
    onOpenFile,
    onCreateProject,
    onImportFiles,
    onToggleTheme,
    onToggleLang
  ]);

  if (!open) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 140,
        background: 'rgba(0,0,0,0.65)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: 'calc(16px + env(safe-area-inset-top)) 14px 14px'
      }}
      onClick={onClose}
    >
      <div
        className="ws-card"
        style={{
          width: '100%',
          maxWidth: 366,
          maxHeight: '72dvh',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          padding: 10
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ws-search-box">
          <Search size={16} color="var(--fg-muted)" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && actions[0]) {
                actions[0].onSelect();
                onClose();
              }
            }}
            placeholder={lang === 'ar' ? 'ابحث عن ملف، مشروع، أمر...' : 'Search file, project, or command...'}
          />
          <button
            type="button"
            onClick={onClose}
            style={{ border: 0, background: 'transparent', cursor: 'pointer', display: 'grid', padding: 4 }}
          >
            <X size={16} color="var(--fg-muted)" />
          </button>
        </div>

        <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {actions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 20, color: 'var(--fg-muted)', fontSize: 13 }}>
              {lang === 'ar' ? 'لا توجد نتائج' : 'No results'}
            </div>
          ) : (
            actions.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="ws-nav-item"
                  onClick={() => {
                    item.onSelect();
                    onClose();
                  }}
                >
                  <Icon size={16} />
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.label}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--fg-muted)', flexShrink: 0 }}>
                    {item.hint || item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
