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

const SECTION_IDS: SectionId[] = [
  'dashboard',
  'files',
  'runtime',
  'editor',
  'database',
  'spreadsheet',
  'documents',
  'media',
  'archives',
  'analyzer',
  'recent',
  'favorites',
  'settings'
];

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
    const quickLabel = lang === 'ar' ? 'أوامر سريعة' : 'Quick Actions';
    const navLabel = lang === 'ar' ? 'الأقسام' : 'Sections';
    const projLabel = lang === 'ar' ? 'المشاريع' : 'Projects';
    const fileLabel = lang === 'ar' ? 'ملفات المشروع النشط' : 'Active Project Files';

    const list: CommandAction[] = [
      { id: 'act-new', label: tr(lang, 'newProject'), group: quickLabel, icon: Plus, onSelect: onCreateProject },
      { id: 'act-imp', label: tr(lang, 'importFiles'), group: quickLabel, icon: Upload, onSelect: onImportFiles },
      { id: 'act-theme', label: tr(lang, 'darkMode') + ' / ' + tr(lang, 'lightMode'), group: quickLabel, icon: Moon, onSelect: onToggleTheme },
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
        hint: `${p.fileCount} files`,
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
    if (!q) return list.slice(0, 24);
    return list.filter(
      (a) => a.label.toLowerCase().includes(q) || (a.hint && a.hint.toLowerCase().includes(q))
    );
  }, [lang, projects, entries, query, onNavigate, onOpenProject, onOpenFile, onCreateProject, onImportFiles, onToggleTheme, onToggleLang]);

  if (!open) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 140,
        background: 'rgba(0,0,0,0.6)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '10vh 16px 16px'
      }}
      onClick={onClose}
    >
      <div
        className="ws-card"
        style={{
          width: '100%',
          maxWidth: 560,
          maxHeight: '72vh',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          padding: 12
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ws-search-box" style={{ maxWidth: 'none', height: 42 }}>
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
            placeholder={lang === 'ar' ? 'اكتب أمراً أو اسم ملف أو قسم...' : 'Type a command, file, or section...'}
          />
          <button
            type="button"
            onClick={onClose}
            style={{ border: 0, background: 'transparent', cursor: 'pointer', display: 'grid', padding: 2 }}
          >
            <X size={15} color="var(--fg-muted)" />
          </button>
        </div>

        <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {actions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 24, color: 'var(--fg-muted)', fontSize: 13 }}>
              {lang === 'ar' ? 'لا توجد نتائج مطابقة' : 'No matching commands'}
            </div>
          ) : (
            actions.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="ws-nav-item"
                  style={{ justifyContent: 'space-between', padding: '9px 10px' }}
                  onClick={() => {
                    item.onSelect();
                    onClose();
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <Icon size={15} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.label}
                    </span>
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
