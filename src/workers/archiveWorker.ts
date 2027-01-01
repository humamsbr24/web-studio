import { safeUnzip, safeUnzipRaw, unpackSmartProjectBundles } from '../io/ArchiveEngine';

interface UnzipRequest {
  id: number;
  buffer: ArrayBuffer;
  preserveRoot?: boolean;
  smartBundles?: boolean;
  archiveName?: string;
}

self.onmessage = (event: MessageEvent<UnzipRequest>) => {
  const { id, buffer, preserveRoot, smartBundles, archiveName } = event.data;
  try {
    const view = new Uint8Array(buffer);
    if (smartBundles) {
      const bundles = unpackSmartProjectBundles(view, archiveName || 'Imported.zip');
      self.postMessage({ id, ok: true, bundles });
      return;
    }
    const files = preserveRoot ? safeUnzipRaw(view) : safeUnzip(view);
    self.postMessage({ id, ok: true, files });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to unpack archive'
    });
  }
};
