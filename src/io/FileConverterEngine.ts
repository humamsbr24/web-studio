import { unzipSync, zipSync } from 'fflate';
import { getExtension } from '../security/SecurityLayer';

export type ConvertCategory = 'image' | 'document' | 'data' | 'archive';

export interface ConvertOptions {
  quality?: number; // 0.1 - 1.0 (for jpg/webp)
  maxWidth?: number; // optional image resize max width
}

export interface ConvertedOutput {
  fileName: string;
  mime: string;
  blob: Blob;
  targetExt: string;
}

const IMAGE_INPUTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'svg', 'ico']);
const DOC_INPUTS = new Set(['txt', 'md', 'markdown', 'html', 'htm', 'docx', 'rtf']);
const DATA_INPUTS = new Set(['json', 'csv', 'tsv', 'yaml', 'yml', 'xml', 'sql']);

export function getSupportedTargetsForFile(fileName: string): string[] {
  const ext = getExtension(fileName);
  if (IMAGE_INPUTS.has(ext)) {
    return ['png', 'jpg', 'webp', 'bmp', 'ico', 'pdf', 'zip', 'txt'].filter((t) => t !== ext || t === 'jpg');
  }
  if (DOC_INPUTS.has(ext)) {
    return ['pdf', 'docx', 'html', 'md', 'txt', 'zip'].filter((t) => t !== ext);
  }
  if (DATA_INPUTS.has(ext)) {
    return ['json', 'csv', 'tsv', 'yaml', 'xml', 'sql', 'html', 'md', 'pdf', 'txt', 'zip'].filter(
      (t) => t !== ext
    );
  }
  if (ext === 'zip') {
    return ['extract'];
  }
  return ['zip', 'txt'];
}

export function detectFileCategory(fileName: string): ConvertCategory {
  const ext = getExtension(fileName);
  if (IMAGE_INPUTS.has(ext)) return 'image';
  if (DOC_INPUTS.has(ext)) return 'document';
  if (DATA_INPUTS.has(ext)) return 'data';
  return 'archive';
}

function baseNameWithoutExt(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx > 0 ? fileName.slice(0, idx) : fileName;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Loads an image Blob into an HTMLImageElement and renders onto a clean 2D canvas.
 */
async function renderImageToCanvas(
  blob: Blob,
  maxWidth?: number
): Promise<{ canvas: HTMLCanvasElement; width: number; height: number }> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image'));
      el.src = url;
    });
    let w = img.naturalWidth || img.width || 512;
    let h = img.naturalHeight || img.height || 512;
    if (maxWidth && maxWidth > 0 && w > maxWidth) {
      const ratio = maxWidth / w;
      w = Math.round(w * ratio);
      h = Math.round(h * ratio);
    }
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.drawImage(img, 0, 0, w, h);
    return { canvas, width: w, height: h };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error(`Browser could not encode ${mime}`));
      },
      mime,
      quality
    );
  });
}

function encodeBmpFromImageData(imageData: ImageData): Blob {
  const { width, height, data } = imageData;
  const rowSize = Math.floor((24 * width + 31) / 32) * 4;
  const pixelArraySize = rowSize * height;
  const fileSize = 54 + pixelArraySize;
  const buf = new ArrayBuffer(fileSize);
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);

  // BMP File Header
  bytes[0] = 0x42; // B
  bytes[1] = 0x4d; // M
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);

  // DIB Header (BITMAPINFOHEADER)
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelArraySize, true);

  for (let y = 0; y < height; y++) {
    const srcY = height - 1 - y;
    const dstRow = 54 + y * rowSize;
    for (let x = 0; x < width; x++) {
      const s = (srcY * width + x) * 4;
      const d = dstRow + x * 3;
      bytes[d] = data[s + 2]; // B
      bytes[d + 1] = data[s + 1]; // G
      bytes[d + 2] = data[s]; // R
    }
  }
  return new Blob([bytes], { type: 'image/bmp' });
}

function wrapPngAsIco(pngBytes: Uint8Array, width: number, height: number): Blob {
  const header = new ArrayBuffer(22);
  const view = new DataView(header);
  view.setUint16(0, 0, true); // Reserved
  view.setUint16(2, 1, true); // Type: 1 = ICO
  view.setUint16(4, 1, true); // Image count

  view.setUint8(6, width >= 256 ? 0 : width);
  view.setUint8(7, height >= 256 ? 0 : height);
  view.setUint8(8, 0);
  view.setUint8(9, 0);
  view.setUint16(10, 1, true);
  view.setUint16(12, 32, true);
  view.setUint32(14, pngBytes.byteLength, true);
  view.setUint32(18, 22, true);

  return new Blob([header, new Uint8Array(pngBytes)], { type: 'image/x-icon' });
}

/**
 * Pure-TS PDF 1.4 generator embedding one or more JPEG pages.
 * Produces genuine, multi-page PDF documents supporting both images and Unicode/Arabic text via high-DPI canvas rasterization.
 */
export function buildPdfFromJpegPages(
  pages: Array<{ jpegBytes: Uint8Array; width: number; height: number }>
): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let cursor = 0;

  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    cursor += b.byteLength;
  };
  const pushStr = (s: string) => pushBytes(encoder.encode(s));

  pushStr('%PDF-1.4\n');

  // Object 1: Catalog
  // Object 2: Pages
  // For each page i (0..N-1):
  //   PageObj = 3 + i * 3
  //   ContentObj = 4 + i * 3
  //   ImageObj = 5 + i * 3
  const pageRefs = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');

  offsets[1] = cursor;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets[2] = cursor;
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [${pageRefs}] /Count ${pages.length} >>\nendobj\n`);

  pages.forEach((p, i) => {
    const pageId = 3 + i * 3;
    const contentId = 4 + i * 3;
    const imgId = 5 + i * 3;

    // A4-proportioned or fit-to-image points (595pt wide max)
    const ptW = 595;
    const ptH = Math.max(200, Math.round((p.height / Math.max(1, p.width)) * ptW));
    const streamCmd = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im0 Do\nQ\n`;
    const streamBytes = encoder.encode(streamCmd);

    offsets[pageId] = cursor;
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );

    offsets[contentId] = cursor;
    pushStr(`${contentId} 0 obj\n<< /Length ${streamBytes.byteLength} >>\nstream\n`);
    pushBytes(streamBytes);
    pushStr('\nendstream\nendobj\n');

    offsets[imgId] = cursor;
    pushStr(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.byteLength} >>\nstream\n`
    );
    pushBytes(p.jpegBytes);
    pushStr('\nendstream\nendobj\n');
  });

  const xrefOffset = cursor;
  const totalObjs = 2 + pages.length * 3;
  pushStr(`xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`);
  for (let id = 1; id <= totalObjs; id++) {
    pushStr(`${String(offsets[id] || 0).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' });
}

async function renderTextDocumentToPdfBlob(text: string): Promise<Blob> {
  const pageW = 1190;
  const pageH = 1684;
  const margin = 76;
  const lineH = 38;
  const maxLinesPerPage = Math.floor((pageH - margin * 2) / lineH);

  const lines: string[] = [];
  const rawLines = text.replace(/\r\n/g, '\n').split('\n');
  const maxChars = 72;
  for (const r of rawLines) {
    if (r.length <= maxChars) {
      lines.push(r);
    } else {
      for (let i = 0; i < r.length; i += maxChars) {
        lines.push(r.slice(i, i + maxChars));
      }
    }
  }
  if (lines.length === 0) lines.push('');

  const pageChunks: string[][] = [];
  for (let i = 0; i < lines.length; i += maxLinesPerPage) {
    pageChunks.push(lines.slice(i, i + maxLinesPerPage));
  }

  const pdfPages: Array<{ jpegBytes: Uint8Array; width: number; height: number }> = [];
  for (const chunk of pageChunks) {
    const canvas = document.createElement('canvas');
    canvas.width = pageW;
    canvas.height = pageH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageW, pageH);
    ctx.fillStyle = '#0F172A';
    ctx.font = '24px -apple-system, BlinkMacSystemFont, "IBM Plex Sans Arabic", sans-serif';

    chunk.forEach((line, idx) => {
      const hasArabic = /[\u0600-\u06FF]/.test(line);
      ctx.direction = hasArabic ? 'rtl' : 'ltr';
      ctx.textAlign = hasArabic ? 'right' : 'left';
      const x = hasArabic ? pageW - margin : margin;
      ctx.fillText(line, x, margin + (idx + 1) * lineH);
    });

    const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', 0.9);
    const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
    pdfPages.push({ jpegBytes, width: pageW, height: pageH });
  }

  return buildPdfFromJpegPages(pdfPages);
}

/**
 * Builds a valid Microsoft Word .docx archive using fflate.
 */
export function buildDocxBlob(text: string): Blob {
  const paragraphs = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(
      (line) =>
        `<w:p><w:r><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`
    )
    .join('');

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${paragraphs}<w:sectPr/></w:body>
</w:document>`;

  const enc = new TextEncoder();
  const zipped = zipSync({
    '[Content_Types].xml': enc.encode(contentTypes),
    '_rels/.rels': enc.encode(rels),
    'word/document.xml': enc.encode(docXml)
  });

  return new Blob([new Uint8Array(zipped)], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  });
}

export function extractTextFromDocx(bytes: Uint8Array): string {
  const unpacked = unzipSync(bytes);
  const docFile = unpacked['word/document.xml'];
  if (!docFile) throw new Error('Invalid DOCX: word/document.xml missing');
  const xml = new TextDecoder('utf-8').decode(docFile);
  return xml
    .replace(/<\/w:p>/g, '\n')
    .replace(/<w:tab\/>/g, '\t')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .trim();
}

function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      row.push(cell);
      cell = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}

function toCsv(rows: Array<Record<string, unknown>>, delimiter = ','): string {
  if (rows.length === 0) return '';
  const headers = Array.from(
    rows.reduce((set, r) => {
      Object.keys(r).forEach((k) => set.add(k));
      return set;
    }, new Set<string>())
  );
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return s.includes(delimiter) || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  const lines = [headers.map(esc).join(delimiter)];
  for (const r of rows) {
    lines.push(headers.map((h) => esc(r[h])).join(delimiter));
  }
  return lines.join('\n');
}

function jsonToSimpleYaml(val: unknown, indent = 0): string {
  const pad = '  '.repeat(indent);
  if (val === null || val === undefined) return 'null';
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (typeof val === 'string') {
    return /[:\n"'#]/.test(val) || val === '' ? JSON.stringify(val) : val;
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return '[]';
    return val
      .map((item) => {
        const formatted = jsonToSimpleYaml(item, indent + 1);
        if (typeof item === 'object' && item !== null) {
          return `${pad}-\n${formatted
            .split('\n')
            .map((l) => `${pad}  ${l.trimStart()}`)
            .join('\n')}`;
        }
        return `${pad}- ${formatted}`;
      })
      .join('\n');
  }
  const entries = Object.entries(val as Record<string, unknown>);
  if (entries.length === 0) return '{}';
  return entries
    .map(([k, v]) => {
      if (typeof v === 'object' && v !== null) {
        return `${pad}${k}:\n${jsonToSimpleYaml(v, indent + 1)}`;
      }
      return `${pad}${k}: ${jsonToSimpleYaml(v, indent + 1)}`;
    })
    .join('\n');
}

function simpleYamlToJson(yamlText: string): unknown {
  const lines = yamlText.replace(/\r\n/g, '\n').split('\n');
  const out: Record<string, unknown> = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx <= 0) continue;
    const k = trimmed.slice(0, colonIdx).trim();
    const rawV = trimmed.slice(colonIdx + 1).trim();
    if (rawV === 'true') out[k] = true;
    else if (rawV === 'false') out[k] = false;
    else if (rawV === 'null') out[k] = null;
    else if (/^-?\d+(\.\d+)?$/.test(rawV)) out[k] = Number(rawV);
    else out[k] = rawV.replace(/^["']|["']$/g, '');
  }
  return out;
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function markdownToSimpleHtml(md: string, title: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const body: string[] = [];
  for (const line of lines) {
    const esc = escapeHtml(line);
    if (/^###\s+/.test(esc)) body.push(`<h3>${esc.replace(/^###\s+/, '')}</h3>`);
    else if (/^##\s+/.test(esc)) body.push(`<h2>${esc.replace(/^##\s+/, '')}</h2>`);
    else if (/^#\s+/.test(esc)) body.push(`<h1>${esc.replace(/^#\s+/, '')}</h1>`);
    else if (/^[-*]\s+/.test(esc)) body.push(`<li>${esc.replace(/^[-*]\s+/, '')}</li>`);
    else if (esc.trim()) body.push(`<p>${esc}</p>`);
  }
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>body{font-family:-apple-system,system-ui,sans-serif;max-width:760px;margin:32px auto;padding:0 18px;line-height:1.7;color:#0F172A}</style></head><body>${body.join('\n')}</body></html>`;
}

export async function convertFile(
  file: File | { name: string; blob: Blob },
  targetExt: string,
  options: ConvertOptions = {}
): Promise<ConvertedOutput> {
  const srcExt = getExtension(file.name);
  const blob = file instanceof File ? file : file.blob;
  const base = baseNameWithoutExt(file.name);
  const target = targetExt.toLowerCase();

  // Universal ZIP packaging
  if (target === 'zip') {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const zipped = zipSync({ [file.name]: bytes }, { level: 6 });
    return {
      fileName: `${base}.zip`,
      mime: 'application/zip',
      blob: new Blob([new Uint8Array(zipped)], { type: 'application/zip' }),
      targetExt: 'zip'
    };
  }

  // Image conversions
  if (IMAGE_INPUTS.has(srcExt)) {
    if (target === 'txt') {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      const dataUri = `data:${blob.type || 'application/octet-stream'};base64,${btoa(bin)}`;
      return {
        fileName: `${base}-base64.txt`,
        mime: 'text/plain',
        blob: new Blob([dataUri], { type: 'text/plain' }),
        targetExt: 'txt'
      };
    }

    const { canvas, width, height } = await renderImageToCanvas(blob, options.maxWidth);
    const quality = options.quality ?? 0.92;

    if (target === 'png') {
      const out = await canvasToBlob(canvas, 'image/png');
      return { fileName: `${base}.png`, mime: 'image/png', blob: out, targetExt: 'png' };
    }
    if (target === 'jpg' || target === 'jpeg') {
      // Fill white background for transparent PNG/SVG -> JPEG
      const jpgCanvas = document.createElement('canvas');
      jpgCanvas.width = width;
      jpgCanvas.height = height;
      const ctx = jpgCanvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(canvas, 0, 0);
      const out = await canvasToBlob(jpgCanvas, 'image/jpeg', quality);
      return { fileName: `${base}.jpg`, mime: 'image/jpeg', blob: out, targetExt: 'jpg' };
    }
    if (target === 'webp') {
      const out = await canvasToBlob(canvas, 'image/webp', quality);
      return { fileName: `${base}.webp`, mime: 'image/webp', blob: out, targetExt: 'webp' };
    }
    if (target === 'bmp') {
      const ctx = canvas.getContext('2d')!;
      const imgData = ctx.getImageData(0, 0, width, height);
      const out = encodeBmpFromImageData(imgData);
      return { fileName: `${base}.bmp`, mime: 'image/bmp', blob: out, targetExt: 'bmp' };
    }
    if (target === 'ico') {
      const icoCanvas = document.createElement('canvas');
      const size = Math.min(256, Math.max(width, height));
      icoCanvas.width = size;
      icoCanvas.height = size;
      icoCanvas.getContext('2d')!.drawImage(canvas, 0, 0, size, size);
      const pngBlob = await canvasToBlob(icoCanvas, 'image/png');
      const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
      const out = wrapPngAsIco(pngBytes, size, size);
      return { fileName: `${base}.ico`, mime: 'image/x-icon', blob: out, targetExt: 'ico' };
    }
    if (target === 'pdf') {
      const jpgCanvas = document.createElement('canvas');
      jpgCanvas.width = width;
      jpgCanvas.height = height;
      const ctx = jpgCanvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(canvas, 0, 0);
      const jpgBlob = await canvasToBlob(jpgCanvas, 'image/jpeg', quality);
      const jpegBytes = new Uint8Array(await jpgBlob.arrayBuffer());
      const pdfBlob = buildPdfFromJpegPages([{ jpegBytes, width, height }]);
      return { fileName: `${base}.pdf`, mime: 'application/pdf', blob: pdfBlob, targetExt: 'pdf' };
    }
  }

  // Extract raw text for document & structured data conversions
  let sourceText = '';
  if (srcExt === 'docx') {
    sourceText = extractTextFromDocx(new Uint8Array(await blob.arrayBuffer()));
  } else {
    sourceText = await blob.text();
  }

  // Parse structured tabular data when applicable
  let records: Array<Record<string, unknown>> | null = null;
  if (srcExt === 'json') {
    try {
      const parsed = JSON.parse(sourceText);
      if (Array.isArray(parsed)) records = parsed.map((x) => (typeof x === 'object' && x ? (x as Record<string, unknown>) : { value: x }));
      else if (parsed && typeof parsed === 'object') records = [parsed as Record<string, unknown>];
    } catch {
      // treat as plain text
    }
  } else if (srcExt === 'csv' || srcExt === 'tsv') {
    const matrix = parseDelimited(sourceText, srcExt === 'tsv' ? '\t' : ',');
    if (matrix.length >= 2) {
      const headers = matrix[0];
      records = matrix.slice(1).map((r) => {
        const obj: Record<string, unknown> = {};
        headers.forEach((h, i) => {
          obj[h || `col_${i + 1}`] = r[i] ?? '';
        });
        return obj;
      });
    }
  } else if (srcExt === 'yaml' || srcExt === 'yml') {
    const obj = simpleYamlToJson(sourceText);
    if (obj && typeof obj === 'object') records = [obj as Record<string, unknown>];
  }

  if (target === 'json') {
    const outText = records
      ? JSON.stringify(records.length === 1 ? records[0] : records, null, 2)
      : JSON.stringify({ content: sourceText }, null, 2);
    return {
      fileName: `${base}.json`,
      mime: 'application/json',
      blob: new Blob([outText], { type: 'application/json' }),
      targetExt: 'json'
    };
  }

  if (target === 'csv' || target === 'tsv') {
    const delim = target === 'tsv' ? '\t' : ',';
    const csv = records
      ? toCsv(records, delim)
      : sourceText
          .split('\n')
          .map((l) => `"${l.replace(/"/g, '""')}"`)
          .join('\n');
    const bom = new Uint8Array([0xef, 0xbb, 0xbf]);
    return {
      fileName: `${base}.${target}`,
      mime: target === 'tsv' ? 'text/tab-separated-values' : 'text/csv',
      blob: new Blob([bom, csv], { type: target === 'tsv' ? 'text/tab-separated-values' : 'text/csv' }),
      targetExt: target
    };
  }

  if (target === 'yaml') {
    const payload = records ? (records.length === 1 ? records[0] : records) : { content: sourceText };
    const yamlStr = jsonToSimpleYaml(payload);
    return {
      fileName: `${base}.yaml`,
      mime: 'text/yaml',
      blob: new Blob([yamlStr], { type: 'text/yaml' }),
      targetExt: 'yaml'
    };
  }

  if (target === 'xml') {
    const items = records || [{ text: sourceText }];
    const xmlStr = `<?xml version="1.0" encoding="UTF-8"?>\n<root>\n${items
      .map(
        (r) =>
          `  <item>\n${Object.entries(r)
            .map(([k, v]) => `    <${k.replace(/[^a-zA-Z0-9_-]/g, '_') || 'field'}>${escapeXml(String(v ?? ''))}</${k.replace(/[^a-zA-Z0-9_-]/g, '_') || 'field'}>`)
            .join('\n')}\n  </item>`
      )
      .join('\n')}\n</root>`;
    return {
      fileName: `${base}.xml`,
      mime: 'application/xml',
      blob: new Blob([xmlStr], { type: 'application/xml' }),
      targetExt: 'xml'
    };
  }

  if (target === 'sql') {
    const table = base.replace(/[^a-zA-Z0-9_]/g, '_') || 'data';
    const items = records || sourceText.split('\n').map((line) => ({ line }));
    const sqlLines = items.map((row) => {
      const cols = Object.keys(row).map((c) => `"${c.replace(/"/g, '')}"`);
      const vals = Object.values(row).map((v) =>
        typeof v === 'number' ? String(v) : `'${String(v ?? '').replace(/'/g, "''")}'`
      );
      return `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${vals.join(', ')});`;
    });
    return {
      fileName: `${base}.sql`,
      mime: 'application/sql',
      blob: new Blob([sqlLines.join('\n')], { type: 'application/sql' }),
      targetExt: 'sql'
    };
  }

  if (target === 'html') {
    let htmlOut = '';
    if (srcExt === 'md' || srcExt === 'markdown') {
      htmlOut = markdownToSimpleHtml(sourceText, base);
    } else if (records && records.length > 0) {
      const cols = Object.keys(records[0]);
      htmlOut = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(base)}</title><style>body{font-family:system-ui,sans-serif;padding:20px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #cbd5e1;padding:8px;text-align:start}th{background:#f1f5f9}</style></head><body><table><thead><tr>${cols
        .map((c) => `<th>${escapeHtml(c)}</th>`)
        .join('')}</tr></thead><tbody>${records
        .map((r) => `<tr>${cols.map((c) => `<td>${escapeHtml(String(r[c] ?? ''))}</td>`).join('')}</tr>`)
        .join('')}</tbody></table></body></html>`;
    } else {
      htmlOut = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(base)}</title></head><body><pre style="font-family:system-ui,sans-serif;white-space:pre-wrap">${escapeHtml(sourceText)}</pre></body></html>`;
    }
    return {
      fileName: `${base}.html`,
      mime: 'text/html',
      blob: new Blob([htmlOut], { type: 'text/html' }),
      targetExt: 'html'
    };
  }

  if (target === 'md') {
    let mdOut = sourceText;
    if (srcExt === 'html' || srcExt === 'htm') {
      mdOut = stripHtmlTags(sourceText);
    } else if (records && records.length > 0) {
      const cols = Object.keys(records[0]);
      mdOut = [
        `| ${cols.join(' | ')} |`,
        `| ${cols.map(() => '---').join(' | ')} |`,
        ...records.map((r) => `| ${cols.map((c) => String(r[c] ?? '').replace(/\|/g, '\\|')).join(' | ')} |`)
      ].join('\n');
    }
    return {
      fileName: `${base}.md`,
      mime: 'text/markdown',
      blob: new Blob([mdOut], { type: 'text/markdown' }),
      targetExt: 'md'
    };
  }

  if (target === 'docx') {
    const plain = srcExt === 'html' || srcExt === 'htm' ? stripHtmlTags(sourceText) : sourceText;
    const docxBlob = buildDocxBlob(plain);
    return {
      fileName: `${base}.docx`,
      mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      blob: docxBlob,
      targetExt: 'docx'
    };
  }

  if (target === 'pdf') {
    const plain = srcExt === 'html' || srcExt === 'htm' ? stripHtmlTags(sourceText) : sourceText;
    const pdfBlob = await renderTextDocumentToPdfBlob(plain);
    return {
      fileName: `${base}.pdf`,
      mime: 'application/pdf',
      blob: pdfBlob,
      targetExt: 'pdf'
    };
  }

  // Fallback TXT
  const plain = srcExt === 'html' || srcExt === 'htm' ? stripHtmlTags(sourceText) : sourceText;
  return {
    fileName: `${base}.txt`,
    mime: 'text/plain',
    blob: new Blob([plain], { type: 'text/plain' }),
    targetExt: 'txt'
  };
}

/**
 * Merges multiple images into a single multi-page PDF document.
 */
export async function mergeImagesToPdf(files: File[], outputName = 'merged-images.pdf', quality = 0.9): Promise<Blob> {
  const pages: Array<{ jpegBytes: Uint8Array; width: number; height: number }> = [];
  for (const f of files) {
    const { canvas, width, height } = await renderImageToCanvas(f);
    const jpgCanvas = document.createElement('canvas');
    jpgCanvas.width = width;
    jpgCanvas.height = height;
    const ctx = jpgCanvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(canvas, 0, 0);
    const jpgBlob = await canvasToBlob(jpgCanvas, 'image/jpeg', quality);
    pages.push({ jpegBytes: new Uint8Array(await jpgBlob.arrayBuffer()), width, height });
  }
  void outputName;
  return buildPdfFromJpegPages(pages);
}

/**
 * Packs multiple files into a single ZIP archive.
 */
export async function packFilesToZip(files: File[]): Promise<Blob> {
  const map: Record<string, Uint8Array> = {};
  for (const f of files) {
    map[f.name] = new Uint8Array(await f.arrayBuffer());
  }
  const zipped = zipSync(map, { level: 6 });
  return new Blob([new Uint8Array(zipped)], { type: 'application/zip' });
}
