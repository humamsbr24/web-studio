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
  onRestoreBackup: (files: FileList) => void;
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ fontSize: 16 }}>{tr(lang, 'settings')}</strong>
        <PWAInstallButton lang={lang} />
      </div>

      <div className="ws-list-group">
        <div className="ws-list-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {theme === 'dark' ? <Moon size={18} /> : <Sun size={18} />}
            <span style={{ fontSize: 14, fontWeight: 600 }}>
              {theme === 'dark' ? tr(lang, 'darkMode') : tr(lang, 'lightMode')}
            </span>
          </div>
          <button type="button" className="ws-btn sm" onClick={onToggleTheme}>
            {theme === 'dark' ? tr(lang, 'lightMode') : tr(lang, 'darkMode')}
          </button>
        </div>

        <div className="ws-list-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Globe size={18} />
            <span style={{ fontSize: 14, fontWeight: 600 }}>{tr(lang, 'language')}</span>
          </div>
          <button type="button" className="ws-btn sm" onClick={onToggleLang}>
            {lang === 'ar' ? tr(lang, 'english') : tr(lang, 'arabic')}
          </button>
        </div>

        <div className="ws-list-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <HardDrive size={18} color="var(--primary)" style={{ flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{tr(lang, 'storageUsed')}</div>
              <div style={{ fontSize: 11.5, color: 'var(--fg-muted)' }}>
                {storageStats ? `${formatBytes(storageStats.usageBytes)} / ${formatBytes(storageStats.quotaBytes)}` : '—'}
              </div>
            </div>
          </div>
          <button type="button" className="ws-btn sm" onClick={onRequestPersist}>
            <ShieldCheck size={14} />
            {storageStats?.persisted ? (lang === 'ar' ? 'مفعّل' : 'Active') : (lang === 'ar' ? 'تفعيل' : 'Enable')}
          </button>
        </div>
      </div>

      <div className="ws-list-group">
        <div className="ws-list-row">
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{tr(lang, 'backupAll')}</div>
            <div style={{ fontSize: 11.5, color: 'var(--fg-muted)' }}>
              {lang === 'ar' ? 'حفظ جميع المشاريع في ملف ZIP واحد' : 'Export all projects as one ZIP'}
            </div>
          </div>
          <button type="button" className="ws-btn primary sm" onClick={onExportBackup}>
            <Download size={14} />
            ZIP
          </button>
        </div>

        <div className="ws-list-row">
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{tr(lang, 'restoreBackup')}</div>
            <div style={{ fontSize: 11.5, color: 'var(--fg-muted)' }}>
              {lang === 'ar' ? 'استعادة المشاريع فوراً من نسخة ZIP' : 'Restore workspace from a backup ZIP'}
            </div>
          </div>
          <label className="ws-btn secondary sm" style={{ cursor: 'pointer' }}>
            <Upload size={14} />
            {lang === 'ar' ? 'استعادة' : 'Restore'}
            <input
              type="file"
              accept=".zip,application/zip,application/x-zip-compressed"
              multiple
              hidden
              onChange={(e) => {
                const files = e.target.files;
                if (files && files.length > 0) {
                  onRestoreBackup(files);
                }
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>
    </div>
  );
};
