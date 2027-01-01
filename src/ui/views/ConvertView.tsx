import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeftRight,
  CheckCircle2,
  Download,
  FileCode2,
  FileImage,
  FileText,
  FolderInput,
  Layers,
  Sparkles,
  Trash2
} from 'lucide-react';
import { safeUnzipAsync } from '../../io/ArchiveEngine';
import {
  convertFile,
  detectFileCategory,
  getSupportedTargetsForFile,
  mergeImagesToPdf,
  packFilesToZip,
  type ConvertCategory,
  type ConvertedOutput
} from '../../io/FileConverterEngine';
import { formatBytes, saveBlobToDevice } from '../../platform/PlatformAdapter';
import { getExtension } from '../../security/SecurityLayer';
import { tr } from '../../services/i18n';
import type { Language, ProjectMeta } from '../../types/studio';
import { useDialog } from '../components/DialogProvider';

interface ConvertViewProps {
  lang: Language;
  activeProject: ProjectMeta | null;
  onSaveToProject?: (fileName: string, blob: Blob) => Promise<void>;
}

interface QueueItem {
  id: string;
  file: File;
  category: ConvertCategory;
  targets: string[];
  selectedTarget: string;
  converting: boolean;
  output?: ConvertedOutput;
  extractedFiles?: Array<{ name: string; data: Uint8Array | string }>;
  error?: string;
}

function getCategoryIcon(cat: ConvertCategory) {
  if (cat === 'image') return FileImage;
  if (cat === 'document') return FileText;
  if (cat === 'data') return FileCode2;
  return Archive;
}

const MAX_WIDTH_OPTIONS: Array<{ label: string; value?: number }> = [
  { label: 'Original', value: undefined },
  { label: '1920px', value: 1920 },
  { label: '1280px', value: 1280 },
  { label: '800px', value: 800 }
];

export const ConvertView: React.FC<ConvertViewProps> = ({ lang, activeProject, onSaveToProject }) => {
  const { toast } = useDialog();
  const pickerRef = useRef<HTMLInputElement | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [quality, setQuality] = useState<number>(90);
  const [maxWidth, setMaxWidth] = useState<number | undefined>(undefined);
  const [batchBusy, setBatchBusy] = useState(false);

  const hasImages = useMemo(() => queue.some((q) => q.category === 'image'), [queue]);
  const imageCount = useMemo(() => queue.filter((q) => q.category === 'image').length, [queue]);

  const addFilesToQueue = (files: FileList | File[]) => {
    const incoming: QueueItem[] = Array.from(files).map((file, idx) => {
      const category = detectFileCategory(file.name);
      const targets = getSupportedTargetsForFile(file.name);
      return {
        id: `${Date.now()}-${idx}-${file.name}`,
        file,
        category,
        targets,
        selectedTarget: targets[0] || 'zip',
        converting: false
      };
    });
    setQueue((prev) => [...prev, ...incoming]);
  };

  const convertSingle = async (item: QueueItem) => {
    setQueue((prev) =>
      prev.map((q) => (q.id === item.id ? { ...q, converting: true, error: undefined } : q))
    );
    try {
      if (item.selectedTarget === 'extract') {
        const bytes = new Uint8Array(await item.file.arrayBuffer());
        const map = await safeUnzipAsync(bytes, { preserveRoot: true });
        const extractedFiles = Object.entries(map).map(([name, data]) => ({ name, data }));
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id ? { ...q, converting: false, extractedFiles, output: undefined } : q
          )
        );
        return;
      }

      const out = await convertFile(item.file, item.selectedTarget, {
        quality: quality / 100,
        maxWidth
      });
      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id ? { ...q, converting: false, output: out, extractedFiles: undefined } : q
        )
      );
    } catch (err) {
      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id ? { ...q, converting: false, error: (err as Error).message } : q
        )
      );
    }
  };

  const handleConvertAll = async () => {
    setBatchBusy(true);
    try {
      for (const item of queue) {
        await convertSingle(item);
      }
      toast(lang === 'ar' ? 'اكتمل تحويل جميع الملفات' : 'All files converted', 'success');
    } finally {
      setBatchBusy(false);
    }
  };

  const handleMergeImagesPdf = async () => {
    const imgs = queue.filter((q) => q.category === 'image').map((q) => q.file);
    if (imgs.length === 0) return;
    setBatchBusy(true);
    try {
      const pdfBlob = await mergeImagesToPdf(imgs, 'merged-images.pdf', quality / 100);
      await saveBlobToDevice(pdfBlob, `images-${Date.now()}.pdf`);
      toast(lang === 'ar' ? 'تم دمج الصور في ملف PDF واحد' : 'Images merged into PDF', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBatchBusy(false);
    }
  };

  const handlePackZip = async () => {
    if (queue.length === 0) return;
    setBatchBusy(true);
    try {
      const zipBlob = await packFilesToZip(queue.map((q) => q.file));
      await saveBlobToDevice(zipBlob, `converted-bundle-${Date.now()}.zip`);
      toast(lang === 'ar' ? 'تم إنشاء ملف ZIP' : 'ZIP archive created', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBatchBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <input
        ref={pickerRef}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) addFilesToQueue(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Filee-style Local Dropzone */}
      <button
        type="button"
        className="ws-dropzone"
        onClick={() => pickerRef.current?.click()}
      >
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 13,
            background: 'var(--primary-soft)',
            color: 'var(--primary)',
            display: 'grid',
            placeItems: 'center'
          }}
        >
          <ArrowLeftRight size={22} />
        </div>
        <strong style={{ fontSize: 15, color: 'var(--fg)' }}>{tr(lang, 'pickConvertFiles')}</strong>
        <span style={{ fontSize: 12, color: 'var(--fg-muted)' }}>
          {lang === 'ar'
            ? 'تحويل فوري على الآيفون 100% بدون رفع لأي خادم'
            : '100% local on-device conversion — zero uploads'}
        </span>
      </button>

      {/* Queue Controls & Image Settings */}
      {queue.length > 0 && (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button
              type="button"
              className="ws-btn primary sm"
              style={{ flex: 1 }}
              disabled={batchBusy}
              onClick={handleConvertAll}
            >
              <Sparkles size={14} />
              {tr(lang, 'convertAll')} ({queue.length})
            </button>

            {imageCount >= 2 && (
              <button
                type="button"
                className="ws-btn secondary sm"
                disabled={batchBusy}
                onClick={handleMergeImagesPdf}
              >
                <Layers size={14} />
                {tr(lang, 'mergeImagesPdf')}
              </button>
            )}

            {queue.length >= 2 && (
              <button
                type="button"
                className="ws-btn sm"
                disabled={batchBusy}
                onClick={handlePackZip}
              >
                <Archive size={14} />
                ZIP
              </button>
            )}

            <button
              type="button"
              className="ws-icon-btn"
              style={{ minWidth: 36, minHeight: 36, color: 'var(--danger)' }}
              onClick={() => setQueue([])}
              title={tr(lang, 'clearQueue')}
            >
              <Trash2 size={15} />
            </button>
          </div>

          {hasImages && (
            <div className="ws-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--fg-muted)' }}>
                  {tr(lang, 'imageQuality')}: <strong style={{ color: 'var(--fg)' }}>{quality}%</strong>
                </span>
                <input
                  type="range"
                  min={20}
                  max={100}
                  step={5}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  style={{ flex: 1, accentColor: 'var(--primary)' }}
                />
              </div>

              <div className="ws-segmented">
                {MAX_WIDTH_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    className={`ws-seg-btn ${maxWidth === opt.value ? 'active' : ''}`}
                    style={{ minHeight: 30, fontSize: 11.5 }}
                    onClick={() => setMaxWidth(opt.value)}
                  >
                    {opt.value ? opt.label : lang === 'ar' ? 'الأصلي' : 'Original'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Queue Rows */}
          <div className="ws-list-group">
            {queue.map((item) => {
              const Icon = getCategoryIcon(item.category);
              const srcExt = getExtension(item.file.name).toUpperCase() || 'FILE';
              const savedPct =
                item.output && item.output.blob.size < item.file.size
                  ? Math.round((1 - item.output.blob.size / Math.max(1, item.file.size)) * 100)
                  : 0;

              return (
                <div
                  key={item.id}
                  style={{
                    padding: '10px 12px',
                    borderBottom: '1px solid var(--border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Icon size={18} color="var(--secondary)" style={{ flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13.5,
                          fontWeight: 600,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {item.file.name}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--fg-muted)', display: 'flex', gap: 6, alignItems: 'center' }}>
                        <span className="ws-lang-tag">{srcExt}</span>
                        <span>{formatBytes(item.file.size)}</span>
                      </div>
                    </div>

                    <select
                      className="ws-select mono"
                      value={item.selectedTarget}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQueue((prev) =>
                          prev.map((q) => (q.id === item.id ? { ...q, selectedTarget: val, output: undefined } : q))
                        );
                      }}
                      aria-label="Target format"
                    >
                      {item.targets.map((t) => (
                        <option key={t} value={t}>
                          {t === 'extract' ? (lang === 'ar' ? 'فك ZIP' : 'UNZIP') : t.toUpperCase()}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      className="ws-btn primary sm"
                      disabled={item.converting}
                      onClick={() => convertSingle(item)}
                    >
                      {item.converting
                        ? '...'
                        : item.selectedTarget === 'extract'
                          ? tr(lang, 'extractAction')
                          : tr(lang, 'convertAction')}
                    </button>
                  </div>

                  {item.error && (
                    <div style={{ fontSize: 12, color: 'var(--danger)' }}>{item.error}</div>
                  )}

                  {item.output && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '7px 10px',
                        borderRadius: 10,
                        background: 'var(--primary-soft)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                        <CheckCircle2 size={15} color="var(--primary)" style={{ flexShrink: 0 }} />
                        <div style={{ minWidth: 0 }}>
                          <div
                            className="mono"
                            style={{
                              fontSize: 12,
                              fontWeight: 700,
                              color: 'var(--fg)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {item.output.fileName}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--fg-muted)' }}>
                            {formatBytes(item.output.blob.size)}
                            {savedPct > 0 ? ` · -${savedPct}%` : ''}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                        <button
                          type="button"
                          className="ws-btn primary sm"
                          onClick={() => saveBlobToDevice(item.output!.blob, item.output!.fileName)}
                        >
                          <Download size={13} />
                          {tr(lang, 'saveToDevice')}
                        </button>
                        {activeProject && onSaveToProject && (
                          <button
                            type="button"
                            className="ws-btn secondary sm"
                            onClick={() => onSaveToProject(item.output!.fileName, item.output!.blob)}
                            title={activeProject.name}
                          >
                            <FolderInput size={13} />
                            {tr(lang, 'saveToProject')}
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {item.extractedFiles && item.extractedFiles.length > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                        padding: '6px 8px',
                        borderRadius: 10,
                        background: 'var(--bg-elevated)',
                        maxHeight: 160,
                        overflowY: 'auto'
                      }}
                    >
                      {item.extractedFiles.map((ef) => (
                        <div
                          key={ef.name}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            padding: '4px 2px',
                            fontSize: 12
                          }}
                        >
                          <span className="mono" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {ef.name}
                          </span>
                          <button
                            type="button"
                            className="ws-btn sm"
                            style={{ minHeight: 28, padding: '0 8px' }}
                            onClick={() =>
                              saveBlobToDevice(
                                typeof ef.data === 'string'
                                  ? new Blob([ef.data], { type: 'text/plain' })
                                  : new Blob([new Uint8Array(ef.data)]),
                                ef.name.split('/').pop() || ef.name
                              )
                            }
                          >
                            <Download size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Clean Format Capabilities Summary when Queue is Empty */}
      {queue.length === 0 && (
        <div className="ws-list-group">
          <div className="ws-list-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <FileImage size={18} color="var(--primary)" style={{ flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                  {lang === 'ar' ? 'الصور والرسوميات' : 'Images & Vector'}
                </div>
                <div className="mono" style={{ fontSize: 11, color: 'var(--fg-muted)' }}>
                  PNG · JPG · WEBP · BMP · ICO · SVG · GIF → PDF
                </div>
              </div>
            </div>
          </div>

          <div className="ws-list-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <FileText size={18} color="var(--secondary)" style={{ flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                  {lang === 'ar' ? 'المستندات والكتب' : 'Documents'}
                </div>
                <div className="mono" style={{ fontSize: 11, color: 'var(--fg-muted)' }}>
                  DOCX · PDF · HTML · Markdown · TXT · RTF
                </div>
              </div>
            </div>
          </div>

          <div className="ws-list-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <FileCode2 size={18} color="var(--warning)" style={{ flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                  {lang === 'ar' ? 'البيانات والأرشيف' : 'Data & Archives'}
                </div>
                <div className="mono" style={{ fontSize: 11, color: 'var(--fg-muted)' }}>
                  JSON · CSV · TSV · YAML · XML · SQL · ZIP
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
