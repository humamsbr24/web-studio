import React from 'react';
import { Download, Globe, HardDrive, Moon, ShieldCheck, Sun, Upload } from 'lucide-react';
import { formatBytes } from '../../platform/PlatformAdapter';
import { tr } from '../../services/i18n';
import type { Language, StorageStats, ThemeMode } from '../../types/studio';
import { PWAInstallButton } from '../components/PWAHelpers';

interface SettingsViewProps {
  lang: Language;
  theme: ThemeMode;
  storageStats: StorageStats | null;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onRequestPersist: () => void;
  onExportBackup: () => void;
  onRestoreBackup: (file: File) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  lang,
  theme,
  storageStats,
  onToggleLang,
  onToggleTheme,
  onRequestPersist,
  onExportBackup,
  onRestoreBackup
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 820, margin: '0 auto' }}>
      <section className="ws-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <strong style={{ fontSize: 16 }}>{tr(lang, 'settings')}</strong>
          <PWAInstallButton lang={lang} />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {theme === 'dark' ? <Moon size={18} /> : <Sun size={18} />}
            <span>{theme === 'dark' ? tr(lang, 'darkMode') : tr(lang, 'lightMode')}</span>
          </div>
          <button type="button" className="ws-btn" onClick={onToggleTheme}>
            {theme === 'dark' ? tr(lang, 'lightMode') : tr(lang, 'darkMode')}
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Globe size={18} />
            <span>{tr(lang, 'language')}</span>
          </div>
          <button type="button" className="ws-btn" onClick={onToggleLang}>
            {lang === 'ar' ? tr(lang, 'english') : tr(lang, 'arabic')}
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border)', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <HardDrive size={18} color="var(--primary)" />
            <div>
              <div>{tr(lang, 'storageUsed')}</div>
              <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>
                {storageStats ? `${formatBytes(storageStats.usageBytes)} / ${formatBytes(storageStats.quotaBytes)}` : '—'}
              </div>
            </div>
          </div>
          <button type="button" className="ws-btn" onClick={onRequestPersist}>
            <ShieldCheck size={15} />
            {storageStats?.persisted ? tr(lang, 'persisted') : tr(lang, 'enablePersist')}
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border)', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div>{tr(lang, 'backupAll')}</div>
            <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>
              {lang === 'ar' ? 'تصدير جميع المشاريع محلياً كملف ZIP' : 'Export all local projects as a ZIP archive'}
            </div>
          </div>
          <button type="button" className="ws-btn primary" onClick={onExportBackup}>
            <Download size={15} />
            {tr(lang, 'backupAll')}
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div>{lang === 'ar' ? 'استعادة نسخة احتياطية (ZIP)' : 'Restore Backup (ZIP)'}</div>
            <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>
              {lang === 'ar' ? 'استيراد واستعادة المشاريع من أرشيف النسخ الاحتياطي' : 'Import and restore projects from a backup ZIP archive'}
            </div>
          </div>
          <label className="ws-btn secondary" style={{ cursor: 'pointer' }}>
            <Upload size={15} />
            {lang === 'ar' ? 'استعادة ZIP' : 'Restore ZIP'}
            <input
              type="file"
              accept=".zip"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onRestoreBackup(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </section>
    </div>
  );
};
