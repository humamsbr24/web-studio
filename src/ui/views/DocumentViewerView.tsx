import React, { useEffect, useState } from 'react';
import { Download, FileText, Printer, Upload } from 'lucide-react';
import { buildZipBlob } from '../../io/ArchiveEngine';
import { saveBlobToDevice } from '../../platform/PlatformAdapter';
import type { Language } from '../../types/studio';

declare global {
  interface Window {
    MD?: {
      page: (src: string, opts?: Record<string, unknown>) => string;
      docx: (src: string, opts?: Record<string, unknown>) => Record<string, string | Uint8Array>;
    };
  }
}

interface DocumentViewerViewProps {
  lang: Language;
}

export const DocumentViewerView: React.FC<DocumentViewerViewProps> = ({ lang }) => {
  const [docName, setDocName] = useState('');
  const [docType, setDocType] = useState<'none' | 'pdf' | 'text' | 'markdown' | 'unsupported'>('none');
  const [textContent, setTextContent] = useState('');
  const [renderedMdHtml, setRenderedMdHtml] = useState('');
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [blobUrl]);

  const handleOpen = async (file: File) => {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    setDocName(file.name);
    const lower = file.name.toLowerCase();

    if (lower.endsWith('.pdf')) {
      setDocType('pdf');
      setBlobUrl(URL.createObjectURL(file));
      return;
    }
    if (/\.(md|markdown|mdown|mkd)$/i.test(lower)) {
      const txt = await file.text();
      setTextContent(txt);
      if (window.MD?.page) {
        setRenderedMdHtml(
          window.MD.page(txt, {
            theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
            standalone: true
          })
        );
      } else {
        setRenderedMdHtml('');
      }
      setDocType('markdown');
      setBlobUrl(null);
      return;
    }
    if (/\.(txt|json|xml|csv|rtf|log)$/i.test(lower)) {
      const txt = await file.text();
      setTextContent(txt);
      setDocType('text');
      setBlobUrl(null);
      return;
    }
    setDocType('unsupported');
    setBlobUrl(null);
  };

  const baseName = (docName || 'document').replace(/\.[^.]+$/, '');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%' }}>
      <div className="ws-card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <FileText size={20} color="var(--primary)" />
          <div>
            <strong style={{ fontSize: 15 }}>{lang === 'ar' ? 'عارض المستندات' : 'Document Viewer'}</strong>
            <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>
              {docName || 'PDF · Markdown (RTL/DOCX/HTML) · TXT · JSON · XML · RTF'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <label className="ws-btn primary" style={{ cursor: 'pointer' }}>
            <Upload size={15} />
            {lang === 'ar' ? 'فتح مستند' : 'Open Document'}
            <input
              type="file"
              accept=".pdf,.md,.markdown,.txt,.json,.xml,.rtf,.csv"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleOpen(f);
                e.target.value = '';
              }}
            />
          </label>
          {docType === 'markdown' && window.MD && (
            <>
              <button
                type="button"
                className="ws-btn"
                onClick={() =>
                  saveBlobToDevice(
                    new Blob([renderedMdHtml], { type: 'text/html;charset=utf-8' }),
                    `${baseName}.html`
                  )
                }
              >
                <Download size={14} /> HTML
              </button>
              <button
                type="button"
                className="ws-btn"
                onClick={() => {
                  const filesMap = window.MD!.docx(textContent, { title: baseName });
                  const docxBlob = buildZipBlob(filesMap);
                  saveBlobToDevice(
                    new Blob([docxBlob], {
                      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                    }),
                    `${baseName}.docx`
                  );
                }}
              >
                <Download size={14} /> DOCX
              </button>
            </>
          )}
          {(docType === 'text' || docType === 'markdown') && (
            <button type="button" className="ws-btn" onClick={() => window.print()}>
              <Printer size={14} />
              {lang === 'ar' ? 'طباعة' : 'Print'}
            </button>
          )}
        </div>
      </div>

      <div className="ws-card" style={{ flex: 1, minHeight: 280, overflow: 'auto', padding: docType === 'pdf' || (docType === 'markdown' && renderedMdHtml) ? 0 : 16 }}>
        {docType === 'none' && (
          <div style={{ textAlign: 'center', color: 'var(--fg-muted)', padding: 40, fontSize: 13.5 }}>
            {lang === 'ar'
              ? 'افتح ملف PDF أو Markdown (مع تصدير HTML وDOCX) أو JSON أو XML أو TXT للمعاينة والطباعة.'
              : 'Open a PDF, Markdown (with HTML & DOCX export), JSON, XML, or TXT document to preview and print.'}
          </div>
        )}
        {docType === 'pdf' && blobUrl && (
          <iframe title="PDF Viewer" src={blobUrl} style={{ width: '100%', height: '100%', border: 0 }} />
        )}
        {docType === 'markdown' && renderedMdHtml && (
          <iframe
            title="Markdown Rich Preview"
            sandbox="allow-scripts allow-modals"
            srcDoc={renderedMdHtml}
            style={{ width: '100%', height: '100%', border: 0 }}
          />
        )}
        {(docType === 'text' || (docType === 'markdown' && !renderedMdHtml)) && (
          <pre dir="auto" className="mono" style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 13.5, lineHeight: 1.65 }}>
            {textContent}
          </pre>
        )}
        {docType === 'unsupported' && (
          <div style={{ color: 'var(--warning)', fontSize: 13.5 }}>
            {lang === 'ar'
              ? 'هذه الصيغة تتطلب معاينة خارجية أو محول مستندات في نسخة سطح المكتب.'
              : 'This document format requires an external viewer or Desktop converter.'}
          </div>
        )}
      </div>
    </div>
  );
};
