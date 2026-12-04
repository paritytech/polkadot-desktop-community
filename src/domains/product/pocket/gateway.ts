// The native hosts' bound on a face file: `MAX_FACE_BYTES` in the Android host, `PocketPreviewLoader.maxBytes` in the
// iOS host.
const MAX_FACE_FILE_BYTES = 256 * 1024;

// A host that never answers would leave the face preview page waiting for good.
const FACE_FILE_TIMEOUT_MS = 15_000;

async function fetchFaceFile(url: string): Promise<{ status: 'fetched'; bytes: Uint8Array } | { status: 'too-large' }> {
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(FACE_FILE_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`[pocket] face file ${url} answered ${response.status}`);
  }

  const length = Number(response.headers.get('content-length'));
  if (length > MAX_FACE_FILE_BYTES) return { status: 'too-large' };

  const body = await response.arrayBuffer();
  if (body.byteLength > MAX_FACE_FILE_BYTES) return { status: 'too-large' };

  return { status: 'fetched', bytes: new Uint8Array(body) };
}

export const pocketGateway = { fetchFaceFile };
