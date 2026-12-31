import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { Language } from '../../types/studio';

export type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface PromptState {
  title: string;
  placeholder?: string;
  defaultValue: string;
  confirmLabel?: string;
  cancelLabel?: string;
  resolve: (value: string | null) => void;
}

interface ConfirmState {
  title: string;
  message?: string;
  danger?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
  resolve: (ok: boolean) => void;
}

interface AlertState {
  title: string;
  message: string;
  okLabel?: string;
  resolve: () => void;
}

interface DialogContextValue {
  toast: (message: string, kind?: ToastKind) => void;
  promptDialog: (title: string, defaultValue?: string, placeholder?: string) => Promise<string | null>;
  confirmDialog: (title: string, message?: string, danger?: boolean) => Promise<boolean>;
  alertDialog: (title: string, message: string) => Promise<void>;
}

const DialogContext = createContext<DialogContextValue | null>(null);

export const useDialog = (): DialogContextValue => {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error('useDialog must be used inside DialogProvider');
  }
  return ctx;
};

export const DialogProvider: React.FC<{ lang: Language; children: React.ReactNode }> = ({
  lang,
  children
}) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [promptState, setPromptState] = useState<PromptState | null>(null);
  const [promptInput, setPromptInput] = useState('');
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [alertState, setAlertState] = useState<AlertState | null>(null);

  const toast = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-4), { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const promptDialog = useCallback(
    (title: string, defaultValue = '', placeholder = ''): Promise<string | null> =>
      new Promise((resolve) => {
        setPromptInput(defaultValue);
        setPromptState({ title, defaultValue, placeholder, resolve });
      }),
    []
  );

  const confirmDialog = useCallback(
    (title: string, message?: string, danger = false): Promise<boolean> =>
      new Promise((resolve) => {
        setConfirmState({ title, message, danger, resolve });
      }),
    []
  );

  const alertDialog = useCallback(
    (title: string, message: string): Promise<void> =>
      new Promise((resolve) => {
        setAlertState({ title, message, resolve });
      }),
    []
  );

  const closePrompt = (val: string | null) => {
    const r = promptState?.resolve;
    setPromptState(null);
    r?.(val);
  };

  const closeConfirm = (ok: boolean) => {
    const r = confirmState?.resolve;
    setConfirmState(null);
    r?.(ok);
  };

  const closeAlert = () => {
    const r = alertState?.resolve;
    setAlertState(null);
    r?.();
  };

  return (
    <DialogContext.Provider value={{ toast, promptDialog, confirmDialog, alertDialog }}>
      {children}

      {/* Toast stack */}
      {toasts.length > 0 && (
        <div
          style={{
            position: 'fixed',
            bottom: 'calc(76px + env(safe-area-inset-bottom))',
            insetInlineStart: 16,
            zIndex: 120,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            maxWidth: 'min(360px, calc(100vw - 32px))',
            pointerEvents: 'none'
          }}
        >
          {toasts.map((t) => {
            const color =
              t.kind === 'error'
                ? 'var(--danger)'
                : t.kind === 'success'
                  ? 'var(--primary)'
                  : 'var(--secondary)';
            const Icon =
              t.kind === 'error'
                ? AlertCircle
                : t.kind === 'success'
                  ? CheckCircle2
                  : Info;
            return (
              <div
                key={t.id}
                className="ws-card"
                style={{
                  pointerEvents: 'auto',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 12px',
                  fontSize: 13,
                  borderColor: color
                }}
              >
                <Icon size={16} color={color} />
                <span style={{ flex: 1, minWidth: 0, wordBreak: 'break-word' }}>{t.message}</span>
                <button
                  type="button"
                  onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                  style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 2, display: 'grid' }}
                >
                  <X size={14} color="var(--fg-muted)" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Custom Prompt Modal */}
      {promptState && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 130,
            background: 'rgba(0,0,0,0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={() => closePrompt(null)}
        >
          <form
            className="ws-card"
            style={{ width: '100%', maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 12 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              closePrompt(promptInput.trim() || null);
            }}
          >
            <strong style={{ fontSize: 15 }}>{promptState.title}</strong>
            <input
              autoFocus
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder={promptState.placeholder}
              style={{
                height: 40,
                padding: '0 12px',
                borderRadius: 10,
                border: '1px solid var(--border-strong)',
                background: 'var(--bg)',
                fontSize: 14,
                outline: 'none'
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="ws-btn" onClick={() => closePrompt(null)}>
                {promptState.cancelLabel || (lang === 'ar' ? 'إلغاء' : 'Cancel')}
              </button>
              <button type="submit" className="ws-btn primary">
                {promptState.confirmLabel || (lang === 'ar' ? 'تأكيد' : 'Confirm')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Custom Confirm Modal */}
      {confirmState && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 130,
            background: 'rgba(0,0,0,0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={() => closeConfirm(false)}
        >
          <div
            className="ws-card"
            style={{ width: '100%', maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 12 }}
            onClick={(e) => e.stopPropagation()}
          >
            <strong style={{ fontSize: 15 }}>{confirmState.title}</strong>
            {confirmState.message && (
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--fg-muted)' }}>{confirmState.message}</p>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="ws-btn" onClick={() => closeConfirm(false)}>
                {confirmState.cancelLabel || (lang === 'ar' ? 'إلغاء' : 'Cancel')}
              </button>
              <button
                type="button"
                className={`ws-btn ${confirmState.danger ? 'danger' : 'primary'}`}
                onClick={() => closeConfirm(true)}
              >
                {confirmState.confirmLabel || (lang === 'ar' ? 'تأكيد' : 'Confirm')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Alert Modal */}
      {alertState && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 130,
            background: 'rgba(0,0,0,0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={closeAlert}
        >
          <div
            className="ws-card"
            style={{ width: '100%', maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 12 }}
            onClick={(e) => e.stopPropagation()}
          >
            <strong style={{ fontSize: 15 }}>{alertState.title}</strong>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--fg-muted)', lineHeight: 1.6 }}>
              {alertState.message}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" className="ws-btn primary" onClick={closeAlert}>
                {alertState.okLabel || (lang === 'ar' ? 'حسناً' : 'OK')}
              </button>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
};
