import React, { useEffect, useRef, useState } from 'react';
import { EditorView, basicSetup } from 'codemirror';
import { EditorState } from '@codemirror/state';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';
import { json } from '@codemirror/lang-json';
import { sql } from '@codemirror/lang-sql';
import { markdown } from '@codemirror/lang-markdown';
import { xml } from '@codemirror/lang-xml';
import { oneDark } from '@codemirror/theme-one-dark';
import { openSearchPanel } from '@codemirror/search';
import { undo, redo } from '@codemirror/commands';
import { Minus, Play, Plus, Redo2, Search, Undo2, Wand2, X } from 'lucide-react';
import { getExtension } from '../../security/SecurityLayer';
import { tr } from '../../services/i18n';
import type { Language, ThemeMode } from '../../types/studio';

interface CodeEditorViewProps {
  lang: Language;
  theme: ThemeMode;
  openTabs: string[];
  activeTab: string | null;
  content: string;
  saveStatus: 'saved' | 'saving';
  onSelectTab: (path: string) => void;
  onCloseTab: (path: string) => void;
  onChangeContent: (path: string, value: string) => void;
  onRun: () => void;
}

function getLanguageExtension(path: string) {
  const ext = getExtension(path);
  switch (ext) {
    case 'html':
    case 'htm':
      return html();
    case 'css':
      return css();
    case 'js':
    case 'mjs':
    case 'cjs':
    case 'jsx':
      return javascript({ jsx: true });
    case 'ts':
    case 'tsx':
      return javascript({ jsx: true, typescript: true });
    case 'json':
      return json();
    case 'sql':
      return sql();
    case 'md':
    case 'markdown':
      return markdown();
    case 'xml':
    case 'svg':
      return xml();
    default:
      return [];
  }
}

export const CodeEditorView: React.FC<CodeEditorViewProps> = ({
  lang,
  theme,
  openTabs,
  activeTab,
  content,
  saveStatus,
  onSelectTab,
  onCloseTab,
  onChangeContent,
  onRun
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [fontSize, setFontSize] = useState<number>(() => {
    try {
      return Number(window.localStorage.getItem('wsEditorFs')) || 14;
    } catch {
      return 14;
    }
  });

  const onChangeRef = useRef(onChangeContent);
  onChangeRef.current = onChangeContent;
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  useEffect(() => {
    if (!containerRef.current || !activeTab) {
      viewRef.current?.destroy();
      viewRef.current = null;
      return;
    }

    const state = EditorState.create({
      doc: content,
      extensions: [
        basicSetup,
        getLanguageExtension(activeTab),
        theme === 'dark' ? oneDark : [],
        EditorView.theme({
          '&': { height: '100%', fontSize: `${fontSize}px` },
          '.cm-scroller': { overflow: 'auto', fontFamily: "'JetBrains Mono', ui-monospace, monospace" }
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && activeTabRef.current) {
            onChangeRef.current(activeTabRef.current, update.state.doc.toString());
          }
        })
      ]
    });

    const view = new EditorView({
      state,
      parent: containerRef.current
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [activeTab, theme, fontSize]);

  // Sync external content changes cleanly without resetting editor unnecessarily
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !activeTab) return;
    const cur = view.state.doc.toString();
    if (cur !== content) {
      view.dispatch({
        changes: { from: 0, to: cur.length, insert: content }
      });
    }
  }, [content, activeTab]);

  const handleFormat = () => {
    const view = viewRef.current;
    if (!view || !activeTab) return;
    const raw = view.state.doc.toString();
    const ext = activeTab.split('.').pop()?.toLowerCase() || '';
    let formatted = raw;

    try {
      if (ext === 'json') {
        formatted = JSON.stringify(JSON.parse(raw), null, 2);
      } else if (ext === 'html' || ext === 'htm' || ext === 'xml' || ext === 'svg') {
        const lines = raw.replace(/>\s*</g, '>\n<').split('\n');
        let indent = 0;
        formatted = lines
          .map((line) => {
            const trimmed = line.trim();
            if (!trimmed) return '';
            if (/^<\//.test(trimmed)) indent = Math.max(0, indent - 1);
            const out = '  '.repeat(indent) + trimmed;
            if (/^<[^/!?][^>]*[^/]>$/.test(trimmed) && !/<\/[^>]+>$/.test(trimmed)) indent++;
            return out;
          })
          .filter(Boolean)
          .join('\n');
      } else {
        // Basic brace/line indentation for CSS, JS, TS, etc.
        let indent = 0;
        formatted = raw
          .split('\n')
          .map((line) => {
            const trimmed = line.trim();
            if (!trimmed) return '';
            if (/^[}\])]/.test(trimmed)) indent = Math.max(0, indent - 1);
            const out = '  '.repeat(indent) + trimmed;
            if (/[{[(]\s*$/.test(trimmed)) indent++;
            return out;
          })
          .join('\n');
      }
    } catch {
      return;
    }

    if (formatted !== raw) {
      view.dispatch({ changes: { from: 0, to: raw.length, insert: formatted } });
      onChangeContent(activeTab, formatted);
    }
  };

  const adjustFont = (delta: number) => {
    setFontSize((prev) => {
      const next = Math.max(11, Math.min(24, prev + delta));
      try {
        window.localStorage.setItem('wsEditorFs', String(next));
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, height: '100%' }}>
      {/* Toolbar */}
      <div
        className="ws-card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '8px 12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="ws-icon-btn"
            onClick={() => viewRef.current && undo(viewRef.current)}
            title="Undo"
          >
            <Undo2 size={15} />
          </button>
          <button
            type="button"
            className="ws-icon-btn"
            onClick={() => viewRef.current && redo(viewRef.current)}
            title="Redo"
          >
            <Redo2 size={15} />
          </button>
          <button
            type="button"
            className="ws-icon-btn"
            onClick={() => viewRef.current && openSearchPanel(viewRef.current)}
            title="Search & Replace"
          >
            <Search size={15} />
          </button>
          <button
            type="button"
            className="ws-icon-btn"
            onClick={handleFormat}
            title={lang === 'ar' ? 'تنسيق الكود' : 'Format code'}
          >
            <Wand2 size={15} />
          </button>
          <button type="button" className="ws-icon-btn" onClick={() => adjustFont(-1)} title="Smaller font">
            <Minus size={14} />
          </button>
          <span className="mono" style={{ fontSize: 12, color: 'var(--fg-muted)' }}>
            {fontSize}px
          </span>
          <button type="button" className="ws-icon-btn" onClick={() => adjustFont(1)} title="Larger font">
            <Plus size={14} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 12, color: saveStatus === 'saving' ? 'var(--warning)' : 'var(--primary)' }}>
            {saveStatus === 'saving' ? tr(lang, 'saving') : tr(lang, 'saved')}
          </span>
          <button type="button" className="ws-btn primary" onClick={onRun}>
            <Play size={14} />
            {tr(lang, 'run')}
          </button>
        </div>
      </div>

      {/* Tabs */}
      {openTabs.length > 0 && (
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
          {openTabs.map((p) => {
            const isActive = p === activeTab;
            return (
              <div
                key={p}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 10px',
                  borderRadius: 9,
                  border: `1px solid ${isActive ? 'var(--primary)' : 'var(--border)'}`,
                  background: isActive ? 'var(--primary-soft)' : 'var(--card)',
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
                onClick={() => onSelectTab(p)}
              >
                <span className="mono">{p.split('/').pop()}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(p);
                  }}
                  style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 0, display: 'grid' }}
                >
                  <X size={13} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Editor Surface */}
      <div
        className="ws-card"
        dir="ltr"
        style={{
          flex: 1,
          minHeight: 280,
          padding: 0,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {activeTab ? (
          <div ref={containerRef} style={{ flex: 1, height: '100%', overflow: 'hidden' }} />
        ) : (
          <div style={{ margin: 'auto', color: 'var(--fg-muted)', fontSize: 14, padding: 24 }}>
            {lang === 'ar' ? 'اختر ملفاً من مدير الملفات لبدء التحرير' : 'Select a file from File Manager to start editing'}
          </div>
        )}
      </div>
    </div>
  );
};
