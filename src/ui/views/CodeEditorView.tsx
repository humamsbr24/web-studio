import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EditorView, basicSetup } from 'codemirror';
import { Compartment, EditorState, type Extension } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { openSearchPanel } from '@codemirror/search';
import { undo, redo } from '@codemirror/commands';
import { Minus, Play, Plus, Redo2, Save, Search, Undo2, Wand2, X } from 'lucide-react';
import { getExtension, getLanguageLabel } from '../../security/SecurityLayer';
import { tr } from '../../services/i18n';
import type { Language, ThemeMode } from '../../types/studio';

interface CodeEditorViewProps {
  lang: Language;
  theme: ThemeMode;
  projectFiles: string[];
  openTabs: string[];
  activeTab: string | null;
  content: string;
  saveStatus: 'saved' | 'saving';
  onSelectTab: (path: string) => void;
  onCloseTab: (path: string) => void;
  onChangeContent: (path: string, value: string) => void;
  onSaveNow: () => void;
  onRun: () => void;
}

const QUICK_KEYS = ['{', '}', '(', ')', '[', ']', '<', '>', '=', '=>', ';', ':', '"', "'", '/', '`'];
const MAX_HIGHLIGHT_CHARS = 200_000;

async function loadLanguageExtension(path: string): Promise<Extension> {
  const ext = getExtension(path);
  try {
    switch (ext) {
      case 'html':
      case 'htm':
      case 'vue':
      case 'svelte':
      case 'astro': {
        const { html } = await import('@codemirror/lang-html');
        return html();
      }
      case 'css':
      case 'less': {
        const { css } = await import('@codemirror/lang-css');
        return css();
      }
      case 'scss':
      case 'sass': {
        const { sass } = await import('@codemirror/lang-sass');
        return sass({ indented: ext === 'sass' });
      }
      case 'js':
      case 'mjs':
      case 'cjs':
      case 'jsx': {
        const { javascript } = await import('@codemirror/lang-javascript');
        return javascript({ jsx: true });
      }
      case 'ts':
      case 'mts':
      case 'cts':
      case 'tsx': {
        const { javascript } = await import('@codemirror/lang-javascript');
        return javascript({ jsx: true, typescript: true });
      }
      case 'json':
      case 'jsonc':
      case 'json5':
      case 'map': {
        const { json } = await import('@codemirror/lang-json');
        return json();
      }
      case 'py':
      case 'pyw': {
        const { python } = await import('@codemirror/lang-python');
        return python();
      }
      case 'php':
      case 'phtml': {
        const { php } = await import('@codemirror/lang-php');
        return php();
      }
      case 'c':
      case 'h':
      case 'cpp':
      case 'cc':
      case 'cxx':
      case 'hpp':
      case 'hh': {
        const { cpp } = await import('@codemirror/lang-cpp');
        return cpp();
      }
      case 'java': {
        const { java } = await import('@codemirror/lang-java');
        return java();
      }
      case 'rs': {
        const { rust } = await import('@codemirror/lang-rust');
        return rust();
      }
      case 'go': {
        const { go } = await import('@codemirror/lang-go');
        return go();
      }
      case 'sql': {
        const { sql } = await import('@codemirror/lang-sql');
        return sql();
      }
      case 'yaml':
      case 'yml': {
        const { yaml } = await import('@codemirror/lang-yaml');
        return yaml();
      }
      case 'md':
      case 'mdx':
      case 'markdown':
      case 'mdown':
      case 'mkd': {
        const { markdown } = await import('@codemirror/lang-markdown');
        return markdown();
      }
      case 'xml':
      case 'svg': {
        const { xml } = await import('@codemirror/lang-xml');
        return xml();
      }
      default:
        return [];
    }
  } catch {
    return [];
  }
}

export const CodeEditorView: React.FC<CodeEditorViewProps> = ({
  lang,
  theme,
  projectFiles,
  openTabs,
  activeTab,
  content,
  saveStatus,
  onSelectTab,
  onCloseTab,
  onChangeContent,
  onSaveNow,
  onRun
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const langCompartmentRef = useRef(new Compartment());
  const lastEmittedRef = useRef<string>(content);
  const initialContentRef = useRef<string>(content);
  initialContentRef.current = content;

  const [fallbackMode, setFallbackMode] = useState(false);
  const [fontSize, setFontSize] = useState<number>(() => {
    try {
      return Number(window.localStorage.getItem('wsEditorFs')) || 13;
    } catch {
      return 13;
    }
  });

  const onChangeRef = useRef(onChangeContent);
  onChangeRef.current = onChangeContent;
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  const visibleProjectFiles = useMemo(() => {
    if (projectFiles.length <= 250) return projectFiles;
    const subset = projectFiles.slice(0, 250);
    if (activeTab && !subset.includes(activeTab)) {
      subset.unshift(activeTab);
    }
    return subset;
  }, [projectFiles, activeTab]);

  useEffect(() => {
    if (!containerRef.current || !activeTab) {
      viewRef.current?.destroy();
      viewRef.current = null;
      return;
    }

    let cancelled = false;
    setFallbackMode(false);
    lastEmittedRef.current = initialContentRef.current;

    const langCompartment = langCompartmentRef.current;
    let view: EditorView | null = null;

    try {
      const state = EditorState.create({
        doc: initialContentRef.current,
        extensions: [
          basicSetup,
          EditorView.lineWrapping,
          langCompartment.of([]),
          theme === 'dark' ? oneDark : [],
          EditorView.theme({
            '&': { height: '100%', fontSize: `${fontSize}px` },
            '.cm-scroller': {
              overflow: 'auto',
              fontFamily: "'JetBrains Mono', ui-monospace, monospace",
              WebkitOverflowScrolling: 'touch'
            }
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && activeTabRef.current) {
              const nextText = update.state.doc.toString();
              lastEmittedRef.current = nextText;
              onChangeRef.current(activeTabRef.current, nextText);
            }
          })
        ]
      });

      view = new EditorView({
        state,
        parent: containerRef.current
      });
      viewRef.current = view;

      // Lazy-load ONLY the needed language parser when file isn't huge/minified
      const docText = initialContentRef.current;
      const isTooLarge = docText.length > MAX_HIGHLIGHT_CHARS;
      if (!isTooLarge) {
        loadLanguageExtension(activeTab).then((ext) => {
          if (cancelled || !viewRef.current || viewRef.current !== view) return;
          try {
            view.dispatch({ effects: langCompartment.reconfigure(ext) });
          } catch {
            // ignore reconfigure race
          }
        });
      }
    } catch {
      setFallbackMode(true);
    }

    return () => {
      cancelled = true;
      view?.destroy();
      if (viewRef.current === view) {
        viewRef.current = null;
      }
    };
  }, [activeTab, theme, fontSize]);

  // Only sync external content updates (never clobber active typing)
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !activeTab) return;
    if (content === lastEmittedRef.current) return;
    const cur = view.state.doc.toString();
    if (cur !== content) {
      lastEmittedRef.current = content;
      view.dispatch({
        changes: { from: 0, to: cur.length, insert: content }
      });
    }
  }, [content, activeTab]);

  const insertSnippet = (snippet: string) => {
    const view = viewRef.current;
    if (!view) return;
    const { from, to } = view.state.selection.main;
    view.dispatch({
      changes: { from, to, insert: snippet },
      selection: { anchor: from + snippet.length }
    });
    view.focus();
  };

  const handleFormat = () => {
    const view = viewRef.current;
    if (!view || !activeTab) return;
    const raw = view.state.doc.toString();
    const ext = getExtension(activeTab);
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
      lastEmittedRef.current = formatted;
      view.dispatch({ changes: { from: 0, to: raw.length, insert: formatted } });
      onChangeContent(activeTab, formatted);
    }
  };

  const adjustFont = (delta: number) => {
    setFontSize((prev) => {
      const next = Math.max(11, Math.min(20, prev + delta));
      try {
        window.localStorage.setItem('wsEditorFs', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, height: '100%' }}>
      {/* File Switcher + Save/Run Row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <select
          value={activeTab || ''}
          onChange={(e) => {
            if (e.target.value) onSelectTab(e.target.value);
          }}
          aria-label="Open file in editor"
          className="ws-select mono"
          style={{ flex: 1, minWidth: 0, height: 38 }}
        >
          {visibleProjectFiles.length === 0 && (
            <option value="">{lang === 'ar' ? 'لا توجد ملفات' : 'No files'}</option>
          )}
          {visibleProjectFiles.length > 0 && !activeTab && (
            <option value="">{lang === 'ar' ? 'اختر ملفاً للتحرير...' : 'Select a file to edit...'}</option>
          )}
          {visibleProjectFiles.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>

        {activeTab && <span className="ws-lang-tag">{getLanguageLabel(activeTab)}</span>}

        <button
          type="button"
          className="ws-icon-btn"
          style={{ minWidth: 38, minHeight: 38, color: saveStatus === 'saving' ? 'var(--warning)' : 'var(--primary)' }}
          onClick={onSaveNow}
          title={saveStatus === 'saving' ? tr(lang, 'saving') : tr(lang, 'saved')}
        >
          <Save size={15} />
        </button>

        <button type="button" className="ws-btn primary sm" style={{ minHeight: 38 }} onClick={onRun}>
          <Play size={14} />
          {tr(lang, 'run')}
        </button>
      </div>

      {/* Compact Editor Tools */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            type="button"
            className="ws-icon-btn"
            style={{ minWidth: 36, minHeight: 34 }}
            onClick={() => viewRef.current && undo(viewRef.current)}
            title="Undo"
          >
            <Undo2 size={14} />
          </button>
          <button
            type="button"
            className="ws-icon-btn"
            style={{ minWidth: 36, minHeight: 34 }}
            onClick={() => viewRef.current && redo(viewRef.current)}
            title="Redo"
          >
            <Redo2 size={14} />
          </button>
          <button
            type="button"
            className="ws-icon-btn"
            style={{ minWidth: 36, minHeight: 34 }}
            onClick={() => viewRef.current && openSearchPanel(viewRef.current)}
            title="Search"
          >
            <Search size={14} />
          </button>
          <button
            type="button"
            className="ws-icon-btn"
            style={{ minWidth: 36, minHeight: 34 }}
            onClick={handleFormat}
            title={lang === 'ar' ? 'تنسيق' : 'Format'}
          >
            <Wand2 size={14} />
          </button>
          <button
            type="button"
            className="ws-icon-btn"
            style={{ minWidth: 32, minHeight: 34 }}
            onClick={() => adjustFont(-1)}
            title="Font -"
          >
            <Minus size={13} />
          </button>
          <button
            type="button"
            className="ws-icon-btn"
            style={{ minWidth: 32, minHeight: 34 }}
            onClick={() => adjustFont(1)}
            title="Font +"
          >
            <Plus size={13} />
          </button>
        </div>

        <span style={{ fontSize: 11.5, color: saveStatus === 'saving' ? 'var(--warning)' : 'var(--primary)' }}>
          {saveStatus === 'saving' ? tr(lang, 'saving') : tr(lang, 'saved')}
        </span>
      </div>

      {/* Horizontal File Tabs */}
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
                  minHeight: 32,
                  padding: '0 9px',
                  borderRadius: 8,
                  border: `1px solid ${isActive ? 'var(--primary)' : 'var(--border)'}`,
                  background: isActive ? 'var(--primary-soft)' : 'var(--card)',
                  fontSize: 12,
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
                  style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 2, display: 'grid' }}
                >
                  <X size={12} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* CodeMirror Surface + iPhone Quick Symbols */}
      <div
        className="ws-card"
        dir="ltr"
        style={{
          flex: 1,
          minHeight: 220,
          padding: 0,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {activeTab ? (
          fallbackMode ? (
            <textarea
              className="mono"
              value={content}
              onChange={(e) => onChangeContent(activeTab, e.target.value)}
              style={{
                flex: 1,
                width: '100%',
                border: 0,
                padding: 12,
                background: 'var(--bg-elevated)',
                color: 'var(--fg)',
                outline: 'none',
                resize: 'none',
                fontSize: 16
              }}
            />
          ) : (
            <>
              <div ref={containerRef} style={{ flex: 1, minHeight: 0, overflow: 'hidden' }} />
              <div className="ws-code-keys">
                {QUICK_KEYS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    className="ws-code-key"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      insertSnippet(k);
                    }}
                    onClick={() => insertSnippet(k)}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </>
          )
        ) : (
          <div style={{ margin: 'auto', color: 'var(--fg-muted)', fontSize: 13.5, padding: 24, textAlign: 'center' }}>
            {lang === 'ar' ? 'اختر ملفاً من القائمة بالأعلى لبدء التحرير' : 'Select a file from the switcher above to start editing'}
          </div>
        )}
      </div>
    </div>
  );
};
