import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Eye,
  Maximize2,
  Minimize2,
  RefreshCw,
  Terminal,
  Trash2,
  X
} from 'lucide-react';
import { buildWebRuntime } from '../../runtime/WebRuntimeEngine';
import { RUNTIME_IFRAME_SANDBOX } from '../../security/SecurityLayer';
import { tr } from '../../services/i18n';
import type { Language, ProjectMeta } from '../../types/studio';

interface WebRuntimeViewProps {
  lang: Language;
  project: ProjectMeta | null;
  entryPoint?: string;
  onChangeEntryPoint?: (entry: string) => void;
}

interface ConsoleEntry {
  type: string;
  msg: string;
  ts: number;
}

export const WebRuntimeView: React.FC<WebRuntimeViewProps> = ({
  lang,
  project,
  entryPoint,
  onChangeEntryPoint
}) => {
  const [srcDoc, setSrcDoc] = useState<string>('');
  const [activeEntry, setActiveEntry] = useState<string>('');
  const [availableEntries, setAvailableEntries] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [mode, setMode] = useState<'preview' | 'console'>('preview');
  const [logFilter, setLogFilter] = useState<'all' | 'log' | 'warn' | 'error'>('all');
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);
  const [evalInput, setEvalInput] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [dismissedErrBanner, setDismissedErrBanner] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!project) {
      setSrcDoc('');
      setAvailableEntries([]);
      return;
    }

    setErrorMsg(null);
    setLogs([]);
    setDismissedErrBanner(false);
    buildWebRuntime(project.id, entryPoint)
      .then((res) => {
        if (cancelled) {
          res.cleanup();
          return;
        }
        const prevCleanup = cleanupRef.current;
        cleanupRef.current = res.cleanup;
        setSrcDoc(res.html);
        setActiveEntry(res.entryPath);
        setAvailableEntries(res.availableEntries);
        setWarnings(res.warnings);
        if (prevCleanup) {
          window.setTimeout(prevCleanup, 500);
        }
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg((err as Error).message);
      });

    return () => {
      cancelled = true;
      const c = cleanupRef.current;
      cleanupRef.current = null;
      if (c) window.setTimeout(c, 500);
    };
  }, [project, entryPoint, reloadTick]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (!e.data?.wsRuntime || e.source !== iframeRef.current?.contentWindow) return;
      const entry = { type: e.data.type, msg: String(e.data.msg), ts: Date.now() };
      setLogs((prev) => [...prev.slice(-300), entry]);
      if (entry.type === 'error') {
        setDismissedErrBanner(false);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  if (!project) {
    return (
      <div className="ws-card" style={{ textAlign: 'center', padding: 32, color: 'var(--fg-muted)' }}>
        {tr(lang, 'noProjects')}
      </div>
    );
  }

  const errCount = logs.filter((l) => l.type === 'error').length;
  const lastErr = [...logs].reverse().find((l) => l.type === 'error');

  const runEval = () => {
    if (!evalInput.trim() || !iframeRef.current?.contentWindow) return;
    setLogs((prev) => [...prev, { type: 'in', msg: `› ${evalInput}`, ts: Date.now() }]);
    iframeRef.current.contentWindow.postMessage({ wsEval: evalInput }, '*');
    setEvalInput('');
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        height: fullscreen ? '100dvh' : '100%',
        position: fullscreen ? 'absolute' : 'relative',
        inset: fullscreen ? 0 : undefined,
        zIndex: fullscreen ? 60 : undefined,
        background: fullscreen ? 'var(--bg)' : undefined,
        padding: fullscreen ? 'calc(10px + env(safe-area-inset-top)) 10px calc(10px + env(safe-area-inset-bottom))' : 0
      }}
    >
      {/* Sleek iOS Browser-Style Runner Bar */}
      <div className="ws-runner-bar">
        <span
          className={`ws-status-dot ${errCount > 0 || errorMsg ? 'error' : warnings.length > 0 ? 'warn' : ''}`}
          aria-hidden="true"
        />

        {availableEntries.length > 0 ? (
          <select
            value={activeEntry}
            onChange={(e) => {
              onChangeEntryPoint?.(e.target.value);
              setReloadTick((t) => t + 1);
            }}
            aria-label="Entry file"
            className="ws-select mono"
            style={{ flex: 1, minWidth: 0, height: 34, border: 0, background: 'transparent', padding: '0 4px' }}
          >
            {availableEntries.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        ) : (
          <strong style={{ flex: 1, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {project.name}
          </strong>
        )}

        <button
          type="button"
          className="ws-icon-btn ghost"
          style={{ minWidth: 36, minHeight: 36 }}
          onClick={() => setReloadTick((t) => t + 1)}
          title={tr(lang, 'reload')}
        >
          <RefreshCw size={15} />
        </button>

        <button
          type="button"
          className="ws-icon-btn ghost"
          style={{ minWidth: 36, minHeight: 36 }}
          onClick={() => setFullscreen((f) => !f)}
          title={tr(lang, 'fullscreen')}
        >
          {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>
      </div>

      {/* Segmented Preview / Console Switcher */}
      <div className="ws-segmented">
        <button
          type="button"
          className={`ws-seg-btn ${mode === 'preview' ? 'active' : ''}`}
          onClick={() => setMode('preview')}
        >
          <Eye size={14} />
          <span>{tr(lang, 'preview')}</span>
        </button>
        <button
          type="button"
          className={`ws-seg-btn ${mode === 'console' ? 'active' : ''}`}
          onClick={() => setMode('console')}
        >
          <Terminal size={14} />
          <span>{tr(lang, 'console')}</span>
          {logs.length > 0 && (
            <span
              className="mono"
              style={{
                fontSize: 10.5,
                padding: '1px 5px',
                borderRadius: 6,
                background: errCount > 0 ? 'var(--danger-soft)' : 'var(--primary-soft)',
                color: errCount > 0 ? 'var(--danger)' : 'var(--primary)'
              }}
            >
              {logs.length}
            </span>
          )}
        </button>
      </div>

      {warnings.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '7px 10px',
            borderRadius: 10,
            background: 'var(--warning-soft)',
            color: 'var(--warning)',
            fontSize: 12
          }}
        >
          <AlertTriangle size={14} style={{ flexShrink: 0 }} />
          <span>{warnings.join(' · ')}</span>
        </div>
      )}

      {/* Preview Stage (kept mounted when switching tabs so app state stays alive!) */}
      <div
        className="ws-preview-stage"
        style={{ display: mode === 'preview' ? 'flex' : 'none' }}
      >
        {errorMsg ? (
          <div style={{ margin: 'auto', padding: 20, textAlign: 'center', color: 'var(--danger)', fontSize: 13.5 }}>
            {errorMsg}
          </div>
        ) : srcDoc ? (
          <iframe
            ref={iframeRef}
            title="Web Studio iPhone Runtime"
            sandbox={RUNTIME_IFRAME_SANDBOX}
            srcDoc={srcDoc}
            className="ws-preview-frame"
          />
        ) : (
          <div style={{ margin: 'auto', color: 'var(--fg-muted)', fontSize: 13 }}>
            {lang === 'ar' ? 'جارٍ تحضير بيئة التشغيل...' : 'Preparing runtime...'}
          </div>
        )}

        {lastErr && !dismissedErrBanner && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '8px 10px',
              background: 'rgba(15, 23, 42, 0.94)',
              borderTop: '1px solid var(--danger)',
              color: '#FCA5A5',
              fontSize: 12
            }}
          >
            <button
              type="button"
              onClick={() => setMode('console')}
              className="mono"
              style={{
                flex: 1,
                border: 0,
                background: 'transparent',
                color: 'inherit',
                textAlign: 'start',
                cursor: 'pointer',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                fontSize: 11.5
              }}
            >
              {lastErr.msg}
            </button>
            <button
              type="button"
              onClick={() => setDismissedErrBanner(true)}
              style={{ border: 0, background: 'transparent', cursor: 'pointer', display: 'grid', padding: 2 }}
            >
              <X size={14} color="#FCA5A5" />
            </button>
          </div>
        )}
      </div>

      {/* Full-Height Console Panel */}
      {mode === 'console' && (
        <div
          className="ws-card"
          style={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            padding: 10
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <div className="ws-segmented" style={{ flex: 1 }}>
              {(['all', 'log', 'warn', 'error'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  className={`ws-seg-btn ${logFilter === lvl ? 'active' : ''}`}
                  style={{ minHeight: 28, fontSize: 11, padding: '0 6px' }}
                  onClick={() => setLogFilter(lvl)}
                >
                  {lvl.toUpperCase()}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className="ws-icon-btn"
                style={{ minWidth: 34, minHeight: 34 }}
                onClick={() => {
                  const text = logs.map((l) => `[${l.type}] ${l.msg}`).join('\n');
                  navigator.clipboard?.writeText(text).catch(() => {});
                }}
                title={tr(lang, 'copy')}
              >
                <Copy size={14} />
              </button>
              <button
                type="button"
                className="ws-icon-btn"
                style={{ minWidth: 34, minHeight: 34, color: 'var(--danger)' }}
                onClick={() => setLogs([])}
                title={tr(lang, 'clearQueue')}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          <div
            className="mono"
            dir="ltr"
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              fontSize: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
              padding: 8,
              borderRadius: 10,
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border)'
            }}
          >
            {logs.length === 0 ? (
              <div style={{ margin: 'auto', color: 'var(--fg-muted)', fontSize: 12 }}>
                {lang === 'ar' ? 'لا توجد مخرجات حتى الآن' : 'No console output yet'}
              </div>
            ) : (
              logs
                .filter((l) =>
                  logFilter === 'all'
                    ? true
                    : logFilter === 'log'
                      ? l.type === 'log' || l.type === 'info' || l.type === 'debug' || l.type === 'in'
                      : l.type === logFilter
                )
                .map((l, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '4px 8px',
                      borderRadius: 7,
                      borderInlineStart: `3px solid ${
                        l.type === 'error'
                          ? 'var(--danger)'
                          : l.type === 'warn'
                            ? 'var(--warning)'
                            : l.type === 'in'
                              ? 'var(--secondary)'
                              : 'var(--primary)'
                      }`,
                      background:
                        l.type === 'error'
                          ? 'var(--danger-soft)'
                          : l.type === 'warn'
                            ? 'var(--warning-soft)'
                            : 'rgba(255,255,255,0.025)',
                      color: l.type === 'error' ? 'var(--danger)' : l.type === 'warn' ? 'var(--warning)' : 'var(--fg)',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word'
                    }}
                  >
                    {l.msg}
                  </div>
                ))
            )}
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <input
              dir="ltr"
              className="mono"
              value={evalInput}
              onChange={(e) => setEvalInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && runEval()}
              placeholder="JS ›"
              style={{
                flex: 1,
                height: 40,
                padding: '0 10px',
                borderRadius: 10,
                border: '1px solid var(--border)',
                background: 'var(--bg-elevated)',
                fontSize: 16
              }}
            />
            <button type="button" className="ws-btn primary sm" style={{ minHeight: 40 }} onClick={runEval}>
              {tr(lang, 'run')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
