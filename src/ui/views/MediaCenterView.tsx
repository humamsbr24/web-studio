import React, { useEffect, useState } from 'react';
import { Download, Film, Upload } from 'lucide-react';
import { formatBytes, saveBlobToDevice } from '../../platform/PlatformAdapter';
import type { Language } from '../../types/studio';

interface MediaCenterViewProps {
  lang: Language;
}

export const MediaCenterView: React.FC<MediaCenterViewProps> = ({ lang }) => {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [kind, setKind] = useState<'image' | 'audio' | 'video' | 'unknown'>('unknown');

  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);

  const handleOpen = (f: File) => {
    if (url) URL.revokeObjectURL(url);
    const nextUrl = URL.createObjectURL(f);
    setFile(f);
    setUrl(nextUrl);
    if (f.type.startsWith('image/') || /\.(png|jpe?g|gif|svg|webp|bmp)$/i.test(f.name)) setKind('image');
    else if (f.type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(f.name)) setKind('audio');
    else if (f.type.startsWith('video/') || /\.(mp4|mov|webm|mkv)$/i.test(f.name)) setKind('video');
    else setKind('unknown');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%' }}>
      <div className="ws-card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Film size={20} color="var(--primary)" />
          <div>
            <strong style={{ fontSize: 15 }}>{lang === 'ar' ? 'مركز الصور والوسائط' : 'Media Center'}</strong>
            <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>
              {file ? `${file.name} · ${formatBytes(file.size)} · ${file.type || 'unknown'}` : 'Images · Audio · Video'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <label className="ws-btn primary" style={{ cursor: 'pointer' }}>
            <Upload size={15} />
            {lang === 'ar' ? 'فتح وسائط' : 'Open Media'}
            <input
              type="file"
              accept="image/*,audio/*,video/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleOpen(f);
                e.target.value = '';
              }}
            />
          </label>
          {file && (
            <button type="button" className="ws-btn" onClick={() => saveBlobToDevice(file, file.name)}>
              <Download size={14} />
              {lang === 'ar' ? 'تصدير' : 'Export'}
            </button>
          )}
        </div>
      </div>

      <div className="ws-card" style={{ flex: 1, display: 'grid', placeItems: 'center', minHeight: 280, overflow: 'auto' }}>
        {!url && (
          <div style={{ color: 'var(--fg-muted)', fontSize: 13.5, textAlign: 'center' }}>
            {lang === 'ar'
              ? 'اختر صورة أو ملف صوت أو فيديو للمعاينة والتشغيل (يعتمد تشغيل الترميزات على دعم المتصفح والنظام).'
              : 'Select an image, audio, or video file to preview/play (codec support depends on browser/OS).'}
          </div>
        )}
        {url && kind === 'image' && (
          <img src={url} alt={file?.name} style={{ maxWidth: '100%', maxHeight: '70vh', borderRadius: 10 }} />
        )}
        {url && kind === 'audio' && <audio controls src={url} style={{ width: '100%', maxWidth: 500 }} />}
        {url && kind === 'video' && (
          <video controls src={url} style={{ maxWidth: '100%', maxHeight: '70vh', borderRadius: 10 }} />
        )}
      </div>
    </div>
  );
};
