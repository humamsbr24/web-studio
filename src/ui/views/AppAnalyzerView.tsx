import React, { useState } from 'react';
import { unzipSync } from 'fflate';
import { Cpu, Download, ShieldAlert, Upload } from 'lucide-react';
import { formatBytes, saveBlobToDevice } from '../../platform/PlatformAdapter';
import { classifyFile, getExtension } from '../../security/SecurityLayer';
import type { FileClassification, Language } from '../../types/studio';

interface AppAnalyzerViewProps {
  lang: Language;
}

interface PackageAnalysis {
  fileName: string;
  fileSize: number;
  ext: string;
  classification: FileClassification;
  formatLabel: string;
  summary: string;
  manifestPreview?: string;
  internalFiles: Array<{ path: string; size: number; data: Uint8Array }>;
}

export const AppAnalyzerView: React.FC<AppAnalyzerViewProps> = ({ lang }) => {
  const [analysis, setAnalysis] = useState<PackageAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = async (file: File) => {
    setError(null);
    try {
      const ext = getExtension(file.name);
      const { classification } = classifyFile(file.name);
      const buf = new Uint8Array(await file.arrayBuffer());

      // Check ZIP-based packages: APK, XAPK, AAB, IPA, JAR
      if (['apk', 'xapk', 'aab', 'ipa', 'jar'].includes(ext)) {
        const unpacked = unzipSync(buf);
        const internalFiles = Object.entries(unpacked)
          .filter(([p]) => !p.endsWith('/'))
          .map(([path, data]) => ({ path, size: data.length, data }));

        const manifestKey =
          Object.keys(unpacked).find((k) => /AndroidManifest\.xml$/i.test(k)) ||
          Object.keys(unpacked).find((k) => /META-INF\/MANIFEST\.MF$/i.test(k)) ||
          Object.keys(unpacked).find((k) => /Info\.plist$/i.test(k));

        let manifestPreview: string | undefined;
        if (manifestKey && manifestKey.endsWith('.MF')) {
          manifestPreview = new TextDecoder('utf-8').decode(unpacked[manifestKey]);
        } else if (manifestKey) {
          manifestPreview = `Found ${manifestKey} (${formatBytes(unpacked[manifestKey].length)}). Binary XML/Plist.`;
        }

        setAnalysis({
          fileName: file.name,
          fileSize: file.size,
          ext: ext.toUpperCase(),
          classification: 'analyzable',
          formatLabel: `${ext.toUpperCase()} Package (ZIP-container)`,
          summary: `${internalFiles.length} internal entries detected. Can inspect structure and extract assets, cannot execute native mobile/JVM binaries in browser.`,
          manifestPreview,
          internalFiles: internalFiles.slice(0, 500)
        });
        return;
      }

      if (ext === 'wasm') {
        const isWasm = buf[0] === 0x00 && buf[1] === 0x61 && buf[2] === 0x73 && buf[3] === 0x6d;
        const version = buf.length >= 8 ? new DataView(buf.buffer).getUint32(4, true) : 0;
        setAnalysis({
          fileName: file.name,
          fileSize: file.size,
          ext: 'WASM',
          classification: isWasm ? 'analyzable' : 'unsupported',
          formatLabel: isWasm ? `WebAssembly Binary (v${version})` : 'Invalid WASM Header',
          summary: isWasm
            ? 'Valid WebAssembly module. Can be inspected and instantiated by compatible JS runtimes.'
            : 'File does not start with \\0asm magic bytes.',
          internalFiles: []
        });
        return;
      }

      if (['exe', 'msi', 'dmg', 'app'].includes(ext)) {
        const isPE = buf[0] === 0x4d && buf[1] === 0x5a; // MZ
        setAnalysis({
          fileName: file.name,
          fileSize: file.size,
          ext: ext.toUpperCase(),
          classification: 'external_app',
          formatLabel: `${ext.toUpperCase()} Native Installer / Executable`,
          summary: isPE
            ? 'Windows PE/MZ executable detected. Requires Windows OS (cannot run in PWA/iOS).'
            : 'Native desktop binary/bundle. Requires target OS to run.',
          internalFiles: []
        });
        return;
      }

      setAnalysis({
        fileName: file.name,
        fileSize: file.size,
        ext: ext.toUpperCase(),
        classification,
        formatLabel: `${ext.toUpperCase()} File`,
        summary: 'Inspected header and classification.',
        internalFiles: []
      });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%' }}>
      <div className="ws-card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Cpu size={20} color="var(--primary)" />
          <div>
            <strong style={{ fontSize: 15 }}>{lang === 'ar' ? 'محلل التطبيقات والحزم' : 'Application Package Analyzer'}</strong>
            <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>
              APK · XAPK · AAB · IPA · JAR · WASM · EXE · MSI · DMG · APP
            </div>
          </div>
        </div>

        <label className="ws-btn primary" style={{ cursor: 'pointer' }}>
          <Upload size={15} />
          {lang === 'ar' ? 'فحص حزمة تطبيق' : 'Analyze Package'}
          <input
            type="file"
            accept=".apk,.xapk,.aab,.ipa,.jar,.wasm,.exe,.msi,.dmg,.app"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleAnalyze(f);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      {error && (
        <div className="ws-card" style={{ borderColor: 'var(--danger)', color: 'var(--danger)', fontSize: 13 }}>
          {error}
        </div>
      )}

      {!analysis ? (
        <div className="ws-card" style={{ textAlign: 'center', color: 'var(--fg-muted)', padding: 40, fontSize: 13.5 }}>
          {lang === 'ar'
            ? 'اختر حزمة تطبيق لفحص نوعها ومحتوياتها وتصنيفها بدقة (لا يتم تشغيل تطبيقات Android/iOS/Windows داخل المتصفح).'
            : 'Select an app package to inspect its format, contents, and classification (native OS binaries are never executed in PWA).'}
        </div>
      ) : (
        <div className="ws-card" style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <strong style={{ fontSize: 16 }}>{analysis.fileName}</strong>
              <div style={{ fontSize: 13, color: 'var(--fg-muted)' }}>
                {analysis.formatLabel} · {formatBytes(analysis.fileSize)}
              </div>
            </div>
            <span className="ws-badge">{analysis.classification}</span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: 10,
              borderRadius: 10,
              background: 'var(--warning-soft)',
              color: 'var(--warning)',
              fontSize: 12.5
            }}
          >
            <ShieldAlert size={16} />
            <span>{analysis.summary}</span>
          </div>

          {analysis.manifestPreview && (
            <pre className="mono" style={{ background: 'var(--bg)', padding: 12, borderRadius: 10, fontSize: 12, overflow: 'auto' }}>
              {analysis.manifestPreview}
            </pre>
          )}

          {analysis.internalFiles.length > 0 && (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--fg-muted)' }}>
                  <th style={{ padding: 8, textAlign: 'start' }}>Internal File</th>
                  <th style={{ padding: 8, textAlign: 'start' }}>Size</th>
                  <th style={{ padding: 8, textAlign: 'end' }}>Extract</th>
                </tr>
              </thead>
              <tbody>
                {analysis.internalFiles.map((f) => (
                  <tr key={f.path} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td className="mono" style={{ padding: 6 }}>{f.path}</td>
                    <td style={{ padding: 6, color: 'var(--fg-muted)' }}>{formatBytes(f.size)}</td>
                    <td style={{ padding: 6, textAlign: 'end' }}>
                      <button
                        type="button"
                        className="ws-icon-btn"
                        style={{ width: 28, height: 28 }}
                        onClick={() => saveBlobToDevice(new Blob([new Uint8Array(f.data)]), f.path.split('/').pop() || 'file')}
                      >
                        <Download size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
};
