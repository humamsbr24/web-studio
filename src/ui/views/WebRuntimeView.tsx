import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Maximize2,
  Minimize2,
  Monitor,
  Play,
  RefreshCw,
  Smartphone,
  Tablet,
  Terminal,
  Trash2
} from 'lucide-react';
import { buildWebRuntime } from '../../runtime/WebRuntimeEngine';
import { RUNTIME_IFRAME_SANDBOX } from '../../security/SecurityLayer';
import { tr } from '../../services/i18n';
import type { Language, ProjectMeta } from '../../types/studio';

interface WebRuntimeViewProps {
  lang: Language;
  project: ProjectMeta | null;
  entryPoint?: string;
}

interface ConsoleEntry {
  type: string;
  msg: string;
  ts: number;
}

export const WebRuntimeView: React.FC<WebRuntimeViewProps> = ({ lang, project, entryPoint }) => {
  const [srcDoc, setSrcDoc] = useState<string>('');
  const [activeEntry, setActiveEntry] = useState<string>('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deviceMode, setDeviceMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [fullscreen, setFullscreen] = useState(false);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [logFilter, setLogFilter] = useState<'all' | 'log' | 'warn' | 'error'>('all');
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);
  const [evalInput, setEvalInput] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!project) {
      setSrcDoc('');
      return;
    }

    setErrorMsg(null);
    setLogs([]);
    buildWebRuntime(project.id, entryPoint)
      .then((res) => {
        if (cancelled) {
          res.cleanup();
          return;
        }
        cleanupRef.current?.();
        cleanupRef.current = res.cleanup;
        setSrcDoc(res.html);
        setActiveEntry(res.entryPath);
        setWarnings(res.warnings);
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg((err as Error).message);
      });

    return () => {
      cancelled = true;
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, [project, entryPoint, reloadTick]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (!e.data?.wsRuntime || e.source !== iframeRef.current?.contentWindow) return;
      const entry = { type: e.data.type, msg: String(e.data.msg), ts: Date.now() };
      setLogs((prev) => [...prev.slice(-300), entry]);
      if (entry.type === 'error') {
        setConsoleOpen(true);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  if (!project) {
    return (
      <div className="ws-card" style={{ textAlign: 'center', padding: 40 }}>
        <p style={{ color: 'var(--fg-muted)', margin: 0 }}>{tr(lang, 'noProjects')}</p>
      </div>
    );
  }

  const errCount = logs.filter((l) => l.type === 'error').length;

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
        gap: 10,
        height: fullscreen ? '100vh' : '100%',
        maxHeight: fullscreen ? '100dvh' : undefined,
        position: fullscreen ? 'fixed' : 'relative',
        inset: fullscreen ? 0 : undefined,
        zIndex: fullscreen ? 60 : undefined,
        background: fullscreen ? 'var(--bg)' : undefined,
        padding: fullscreen ? 10 : 0
      }}
    >
      {/* Runtime Toolbar */}
      <div
        className="ws-card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: '8px 12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Play size={16} color="var(--primary)" />
          <strong style={{ fontSize: 13.5 }}>{project.name}</strong>
          {activeEntry && <span className="ws-badge mono">{activeEntry}</span>}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button type="button" className="ws-btn" onClick={() => setReloadTick((t) => t + 1)}>
            <RefreshCw size={14} />
            {tr(lang, 'reload')}
          </button>
          <button
            type="button"
            className={`ws-btn ${deviceMode === 'desktop' ? 'secondary' : ''}`}
            onClick={() => setDeviceMode('desktop')}
          >
            <Monitor size={14} />
            {tr(lang, 'desktopView')}
          </button>
          <button
            type="button"
            className={`ws-btn ${deviceMode === 'tablet' ? 'secondary' : ''}`}
            onClick={() => setDeviceMode('tablet')}
            title={lang === 'ar' ? 'عرض التابلت' : 'Tablet View'}
          >
            <Tablet size={14} />
          </button>
          <button
            type="button"
            className={`ws-btn ${deviceMode === 'mobile' ? 'secondary' : ''}`}
            onClick={() => setDeviceMode('mobile')}
          >
            <Smartphone size={14} />
            {tr(lang, 'mobileView')}
          </button>
          <button
            type="button"
            className={`ws-btn ${consoleOpen ? 'primary' : ''}`}
            onClick={() => setConsoleOpen((o) => !o)}
          >
            <Terminal size={14} />
            {tr(lang, 'console')}
            {errCount > 0 && <span style={{ color: 'var(--danger)', fontWeight: 800 }}>({errCount})</span>}
          </button>
          <button type="button" className="ws-icon-btn" onClick={() => setFullscreen((f) => !f)} title={tr(lang, 'fullscreen')}>
            {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
      </div>

      {warnings.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 12px',
            borderRadius: 10,
            background: 'var(--warning-soft)',
            color: 'var(--warning)',
            fontSize: 12.5
          }}
        >
          <AlertTriangle size={15} />
          <span>{warnings.join(' · ')}</span>
        </div>
      )}

      {errorMsg ? (
        <div className="ws-card" style={{ color: 'var(--danger)' }}>
          {errorMsg}
        </div>
      ) : (
        <div
          style={{
            flex: 1,
            minHeight: 260,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'stretch',
            background: '#05070a',
            borderRadius: 14,
            border: '1px solid var(--border)',
            overflow: 'hidden',
            padding: deviceMode === 'desktop' ? 0 : 14
          }}
        >
          <iframe
            ref={iframeRef}
            title="Web Studio Isolated Runtime"
            sandbox={RUNTIME_IFRAME_SANDBOX}
            srcDoc={srcDoc}
            style={{
              width: deviceMode === 'mobile' ? 390 : deviceMode === 'tablet' ? 768 : '100%',
              maxWidth: '100%',
              height: '100%',
              border: deviceMode === 'desktop' ? 0 : '1px solid var(--border-strong)',
              borderRadius: deviceMode === 'desktop' ? 0 : 20,
              background: '#ffffff'
            }}
          />
        </div>
      )}

      {consoleOpen && (
        <div className="ws-card" style={{ height: 240, display: 'flex', flexDirection: 'column', gap: 8, padding: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <strong style={{ fontSize: 13 }}>{tr(lang, 'console')}</strong>
              {(['all', 'log', 'warn', 'error'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  className={`ws-btn ${logFilter === lvl ? 'secondary' : ''}`}
                  style={{ height: 24, padding: '0 8px', fontSize: 11 }}
                  onClick={() => setLogFilter(lvl)}
                >
                  {lvl.toUpperCase()}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="ws-btn"
                style={{ height: 28 }}
                onClick={() => {
                  const text = logs.map((l) => `[${l.type}] ${l.msg}`).join('\n');
                  navigator.clipboard?.writeText(text).catch(() => {});
                }}
              >
                <Copy size={13} />
              </button>
              <button type="button" className="ws-btn" style={{ height: 28 }} onClick={() => setLogs([])}>
                <Trash2 size={13} />
                {lang === 'ar' ? 'مسح' : 'Clear'}
              </button>
            </div>
          </div>
          <div className="mono" style={{ flex: 1, overflowY: 'auto', fontSize: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {logs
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
                    color: l.type === 'error' ? 'var(--danger)' : l.type === 'warn' ? 'var(--warning)' : 'var(--fg)',
                    whiteSpace: 'pre-wrap'
                  }}
                >
                  {l.msg}
                </div>
              ))}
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
                height: 34,
                padding: '0 10px',
                borderRadius: 8,
                border: '1px solid var(--border)',
                background: 'var(--bg)'
              }}
            />
            <button type="button" className="ws-btn primary" style={{ height: 34 }} onClick={runEval}>
              {tr(lang, 'run')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
