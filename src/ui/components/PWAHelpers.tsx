import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Share, WifiOff, X } from 'lucide-react';
import type { Language } from '../../types/studio';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent || '';
    const ios =
      /iPad|iPhone|iPod/.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    setIsIOS(ios);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install
  };
}

export const PWAInstallButton: React.FC<{ lang: Language; compact?: boolean }> = ({
  lang,
  compact = false
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        className={compact ? 'ws-icon-btn' : 'ws-btn primary'}
        onClick={install}
        title={lang === 'ar' ? 'تثبيت التطبيق' : 'Install App'}
      >
        <Download size={16} />
        {!compact && <span>{lang === 'ar' ? 'تثبيت التطبيق' : 'Install App'}</span>}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          className={compact ? 'ws-icon-btn' : 'ws-btn'}
          onClick={() => setShowIOSGuide(true)}
          title={lang === 'ar' ? 'تثبيت على الآيفون' : 'Install on iOS'}
        >
          <Share size={15} />
          {!compact && <span>{lang === 'ar' ? 'تثبيت على الآيفون' : 'Install on iOS'}</span>}
        </button>

        {showIOSGuide && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 135,
              background: 'rgba(0,0,0,0.6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16
            }}
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="ws-card"
              style={{ width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 12 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 15 }}>
                  {lang === 'ar' ? 'تثبيت Web Studio على الآيفون / الآيباد' : 'Install Web Studio on iOS'}
                </strong>
                <button
                  type="button"
                  className="ws-icon-btn"
                  style={{ width: 30, height: 30 }}
                  onClick={() => setShowIOSGuide(false)}
                >
                  <X size={14} />
                </button>
              </div>
              <ol style={{ margin: 0, paddingInlineStart: 20, fontSize: 13.5, lineHeight: 1.8, color: 'var(--fg-muted)' }}>
                <li>
                  {lang === 'ar'
                    ? 'اضغط على زر المشاركة (Share) في شريط Safari.'
                    : 'Tap the Share button in the Safari toolbar.'}
                </li>
                <li>
                  {lang === 'ar'
                    ? 'مرّر للأسفل واختر "إضافة إلى الشاشة الرئيسية".'
                    : 'Scroll down and tap "Add to Home Screen".'}
                </li>
                <li>
                  {lang === 'ar'
                    ? 'اضغط "إضافة" ليظهر التطبيق ويعمل دون إنترنت.'
                    : 'Tap "Add" to launch it like a native offline app.'}
                </li>
              </ol>
              <button type="button" className="ws-btn primary" onClick={() => setShowIOSGuide(false)}>
                {lang === 'ar' ? 'حسناً' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC<{ lang: Language }> = ({ lang }) => {
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 'calc(72px + env(safe-area-inset-bottom))',
        insetInlineEnd: 14,
        zIndex: 110,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '7px 12px',
        borderRadius: 10,
        background: 'var(--warning)',
        color: '#0B0F14',
        fontSize: 12,
        fontWeight: 700,
        boxShadow: 'var(--shadow)'
      }}
    >
      <WifiOff size={14} />
      <span>{lang === 'ar' ? 'وضع عدم الاتصال — يتم استخدام النسخة المحلية' : 'Offline Mode — Using local cache'}</span>
    </div>
  );
};

export const PWAUpdateBanner: React.FC<{ lang: Language }> = ({ lang }) => {
  const [hasUpdate, setHasUpdate] = useState(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let mounted = true;

    const handleControllerChange = () => {
      if (mounted) setHasUpdate(true);
    };
    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
    return () => {
      mounted = false;
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
    };
  }, []);

  if (!hasUpdate) return null;

  return (
    <div
      className="ws-card"
      style={{
        position: 'fixed',
        top: 'calc(66px + env(safe-area-inset-top))',
        insetInlineEnd: 14,
        zIndex: 115,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '9px 12px',
        borderColor: 'var(--primary)',
        fontSize: 12.5
      }}
    >
      <span>{lang === 'ar' ? 'يتوفر تحديث جديد للتطبيق' : 'A new update is available'}</span>
      <button type="button" className="ws-btn primary" style={{ height: 30, fontSize: 12 }} onClick={() => window.location.reload()}>
        <RefreshCw size={13} />
        {lang === 'ar' ? 'تحديث' : 'Reload'}
      </button>
      <button
        type="button"
        onClick={() => setHasUpdate(false)}
        style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 2, display: 'grid' }}
      >
        <X size={14} color="var(--fg-muted)" />
      </button>
    </div>
  );
};
