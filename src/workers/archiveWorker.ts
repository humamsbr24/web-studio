import { safeUnzip } from '../io/ArchiveEngine';

interface UnzipRequest {
  id: number;
  buffer: ArrayBuffer;
}

self.onmessage = (event: MessageEvent<UnzipRequest>) => {
  const { id, buffer } = event.data;
  try {
    const files = safeUnzip(new Uint8Array(buffer));
    self.postMessage({ id, ok: true, files });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to unpack archive'
    });
  }
};
