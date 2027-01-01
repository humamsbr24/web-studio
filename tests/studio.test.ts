import { describe, expect, it } from 'vitest';
import { zipSync } from 'fflate';
import { buildZipBlob, safeUnzip, safeUnzipRaw, unpackSmartProjectBundles } from '../src/io/ArchiveEngine';
import {
  buildDocxBlob,
  buildPdfFromJpegPages,
  convertFile,
  extractTextFromDocx,
  getSupportedTargetsForFile
} from '../src/io/FileConverterEngine';
import { transpileModuleCode } from '../src/runtime/WebRuntimeEngine';
import {
  checkZipBombRatio,
  classifyFile,
  getLanguageLabel,
  isTextExtension,
  sanitizeRelativePath
} from '../src/security/SecurityLayer';
import { detectBestEntryPointFromPaths } from '../src/storage/StorageEngine';

describe('SecurityLayer', () => {
  it('blocks path traversal and prototype pollution segments', () => {
    expect(() => sanitizeRelativePath('../secret.txt')).toThrow();
    expect(() => sanitizeRelativePath('a/../../b.js')).toThrow();
    expect(() => sanitizeRelativePath('__proto__/pollute.js')).toThrow();
    expect(() => sanitizeRelativePath('C:\\Windows\\system32')).toThrow();
    expect(sanitizeRelativePath('/src/app.ts')).toBe('src/app.ts');
  });

  it('detects suspicious Zip Bomb compression ratios', () => {
    expect(() => checkZipBombRatio(100, 1000000)).toThrow();
    expect(() => checkZipBombRatio(1000, 2000)).not.toThrow();
  });

  it('recognizes multi-language code extensions and labels', () => {
    expect(isTextExtension('src/App.tsx')).toBe(true);
    expect(isTextExtension('server/main.py')).toBe(true);
    expect(isTextExtension('api/index.php')).toBe(true);
    expect(isTextExtension('core/lib.rs')).toBe(true);
    expect(isTextExtension('cmd/main.go')).toBe(true);
    expect(isTextExtension('native/app.cpp')).toBe(true);
    expect(getLanguageLabel('src/App.tsx')).toBe('TSX');
    expect(getLanguageLabel('server/main.py')).toBe('Python');
    expect(getLanguageLabel('core/lib.rs')).toBe('Rust');
    expect(classifyFile('src/main.ts').classification).toBe('runnable');
    expect(classifyFile('main.py').classification).toBe('code');
  });
});

describe('ArchiveEngine', () => {
  it('strips GitHub-style single top-level folder on project ZIP import and preserves UTF-8', () => {
    const rawZip = zipSync({
      'my-repo-main/index.html': new TextEncoder().encode('<h1>مرحباً</h1>'),
      'my-repo-main/src/main.ts': new TextEncoder().encode('const x: number = 42;')
    });
    const unpacked = safeUnzip(rawZip);
    expect(unpacked['index.html']).toBe('<h1>مرحباً</h1>');
    expect(unpacked['src/main.ts']).toBe('const x: number = 42;');
  });

  it('unpacks multi-app ZIPs and nested ZIP-of-ZIPs into distinct projects', () => {
    const inner1 = zipSync({ 'repo1-main/index.html': new TextEncoder().encode('<h1>One</h1>') });
    const inner2 = zipSync({ 'repo2-main/index.html': new TextEncoder().encode('<h1>Two</h1>') });
    const outer = zipSync({ 'app1.zip': inner1, 'app2.zip': inner2 });
    const bundles = unpackSmartProjectBundles(outer, 'apps.zip');
    expect(bundles).toHaveLength(2);
    expect(bundles[0].name).toBe('repo1');
    expect(bundles[0].files['index.html']).toBe('<h1>One</h1>');
    expect(bundles[1].name).toBe('repo2');
    expect(bundles[1].files['index.html']).toBe('<h1>Two</h1>');

    const multiFolder = zipSync({
      'shop-app/index.html': new TextEncoder().encode('<h1>Shop</h1>'),
      'blog-app/package.json': new TextEncoder().encode('{"name":"blog"}')
    });
    const folderBundles = unpackSmartProjectBundles(multiFolder, 'workspace.zip');
    expect(folderBundles).toHaveLength(2);
  });

  it('preserves project root folders when restoring multi-project workspace backups', () => {
    const rawZip = zipSync({
      'AppOne/index.html': new TextEncoder().encode('<h1>1</h1>'),
      'AppTwo/main.ts': new TextEncoder().encode('console.log(2);')
    });
    const unpacked = safeUnzipRaw(rawZip);
    expect(unpacked['AppOne/index.html']).toBe('<h1>1</h1>');
    expect(unpacked['AppTwo/main.ts']).toBe('console.log(2);');
  });

  it('builds valid ZIP blobs cleanly', async () => {
    const blob = buildZipBlob({
      'index.html': '<p>OK</p>',
      'app.ts': 'export const ok: boolean = true;'
    });
    expect(blob.size).toBeGreaterThan(20);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const roundtrip = safeUnzip(bytes);
    expect(roundtrip['app.ts']).toBe('export const ok: boolean = true;');
  });
});

describe('WebRuntimeEngine & Entry Detection', () => {
  it('compiles TypeScript and TSX to browser-runnable JavaScript', () => {
    const jsFromTs = transpileModuleCode('src/math.ts', 'export const add = (a: number, b: number): number => a + b;');
    expect(jsFromTs).toContain('export const add = (a, b) => a + b;');
    expect(jsFromTs).not.toContain(': number');

    const jsFromTsx = transpileModuleCode('src/App.tsx', 'export function App({ title }: { title: string }) { return <h1>{title}</h1>; }');
    expect(jsFromTsx).toContain('_jsx');
    expect(jsFromTsx).not.toContain(': { title: string }');
  });

  it('selects best runnable entry point automatically', () => {
    expect(detectBestEntryPointFromPaths(['style.css', 'dist/index.html', 'index.html'])).toBe('index.html');
    expect(detectBestEntryPointFromPaths(['src/App.tsx', 'src/utils.ts'])).toBe('src/App.tsx');
    expect(detectBestEntryPointFromPaths(['README.md'])).toBe('README.md');
  });
});

describe('FileConverterEngine', () => {
  it('lists appropriate target formats per file category', () => {
    expect(getSupportedTargetsForFile('photo.png')).toContain('webp');
    expect(getSupportedTargetsForFile('photo.png')).toContain('pdf');
    expect(getSupportedTargetsForFile('notes.md')).toContain('docx');
    expect(getSupportedTargetsForFile('data.csv')).toContain('json');
    expect(getSupportedTargetsForFile('bundle.zip')).toEqual(['extract']);
  });

  it('builds and extracts valid DOCX files', async () => {
    const docxBlob = buildDocxBlob('مرحباً بك\nHello World');
    const bytes = new Uint8Array(await docxBlob.arrayBuffer());
    const extracted = extractTextFromDocx(bytes);
    expect(extracted).toContain('مرحباً بك');
    expect(extracted).toContain('Hello World');
  });

  it('builds valid PDF 1.4 documents from JPEG pages', async () => {
    const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const pdf = buildPdfFromJpegPages([{ jpegBytes: fakeJpeg, width: 400, height: 300 }]);
    const raw = await pdf.text();
    expect(raw.startsWith('%PDF-1.4')).toBe(true);
    expect(raw.trim().endsWith('%%EOF')).toBe(true);
  });

  it('converts between JSON, CSV, YAML, XML, SQL, Markdown, and HTML', async () => {
    const jsonInput = {
      name: 'rows.json',
      blob: new Blob([JSON.stringify([{ name: 'Ali', score: 95 }, { name: 'Sara', score: 98 }])], {
        type: 'application/json'
      })
    };

    const csvOut = await convertFile(jsonInput, 'csv');
    expect(csvOut.fileName).toBe('rows.csv');
    expect(await csvOut.blob.text()).toContain('Ali,95');

    const yamlOut = await convertFile(jsonInput, 'yaml');
    expect(await yamlOut.blob.text()).toContain('name: Ali');

    const sqlOut = await convertFile(jsonInput, 'sql');
    expect(await sqlOut.blob.text()).toContain('INSERT INTO rows');

    const xmlOut = await convertFile(jsonInput, 'xml');
    expect(await xmlOut.blob.text()).toContain('<score>98</score>');

    const mdOut = await convertFile(jsonInput, 'md');
    expect(await mdOut.blob.text()).toContain('| Ali | 95 |');
  });
});
