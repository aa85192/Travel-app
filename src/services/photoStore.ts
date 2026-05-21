/**
 * Photo store
 *  - Source of truth: Google Drive (via Cloudflare Worker proxy)
 *  - Cache: IndexedDB on the uploading device for instant / offline access
 *
 * Photo IDs are Google Drive file IDs and are persisted inside trip JSON,
 * so syncing trip data is enough — every device can resolve the URL via
 * the Worker proxy.
 */
import { get, set, del, keys, createStore } from 'idb-keyval';
import imageCompression from 'browser-image-compression';
import { abortAfter } from '../utils/abortAfter';

const photoStore = createStore('travel-app-photos', 'photos');
const WORKER_URL = 'https://visa-rate.aa85192.workers.dev';

const COMPRESSION_OPTIONS = {
  maxSizeMB: 0.3,
  maxWidthOrHeight: 1280,
  useWebWorker: true,
  fileType: 'image/webp' as const,
  initialQuality: 0.8,
};

// Cap each step so the UI doesn't sit on "上傳中…" forever when the Worker
// is cold, the network is flaky, or the webworker fails to spin up.
const COMPRESS_TIMEOUT_MS = 45_000;
const UPLOAD_TIMEOUT_MS   = 60_000;

async function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      p,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} 超時（${Math.round(ms / 1000)}s）`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function compressImage(file: File): Promise<Blob> {
  try {
    return await withTimeout(imageCompression(file, COMPRESSION_OPTIONS), COMPRESS_TIMEOUT_MS, '影像壓縮');
  } catch (e) {
    // If the web worker route fails (some Safari + CSP combos hang), retry
    // on the main thread before giving up.
    console.warn('[photoStore] compression with webworker failed, retrying on main thread:', e);
    return withTimeout(
      imageCompression(file, { ...COMPRESSION_OPTIONS, useWebWorker: false }),
      COMPRESS_TIMEOUT_MS,
      '影像壓縮',
    );
  }
}

/** Compress, upload to Drive via Worker, cache locally. Returns Drive fileId. */
export async function savePhoto(file: File | Blob): Promise<string> {
  const blob = file instanceof File ? await compressImage(file) : file;
  const res = await fetch(`${WORKER_URL}/photo`, {
    method: 'POST',
    headers: { 'Content-Type': blob.type || 'image/webp' },
    body: blob,
    // Without an abort signal a stalled Cloudflare cold-start or a flaky
    // mobile connection leaves the UI sitting on "上傳中…" forever.
    signal: abortAfter(UPLOAD_TIMEOUT_MS),
  });
  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`upload failed (${res.status}): ${errBody.slice(0, 200)}`);
  }
  const { id } = (await res.json()) as { id: string };
  await set(id, blob, photoStore);
  return id;
}

// Cap the URL cache so a long session viewing hundreds of photos can't
// hold blob URLs in memory indefinitely. When the cache exceeds the limit
// we evict the oldest entries (revoking blob URLs along the way).
const MAX_URL_CACHE = 120;
const urlCache = new Map<string, string>();

function rememberUrl(id: string, url: string): void {
  if (urlCache.has(id)) urlCache.delete(id); // re-insert at the end for LRU
  urlCache.set(id, url);
  while (urlCache.size > MAX_URL_CACHE) {
    const oldestKey = urlCache.keys().next().value as string | undefined;
    if (!oldestKey) break;
    const oldestUrl = urlCache.get(oldestKey);
    if (oldestUrl && oldestUrl.startsWith('blob:')) URL.revokeObjectURL(oldestUrl);
    urlCache.delete(oldestKey);
  }
}

/**
 * Resolve a photoId to a displayable URL.
 *   IndexedDB hit → blob URL (fast, offline)
 *   miss          → Worker proxy URL (pulls from Drive on demand)
 */
export async function getPhotoUrl(id: string): Promise<string | null> {
  if (!id) return null;
  const cached = urlCache.get(id);
  if (cached) {
    rememberUrl(id, cached); // bump LRU position
    return cached;
  }
  try {
    const blob = await get<Blob>(id, photoStore);
    if (blob) {
      const url = URL.createObjectURL(blob);
      rememberUrl(id, url);
      return url;
    }
  } catch (e) {
    console.warn('[photoStore] IndexedDB read failed, falling back to remote:', e);
  }
  const url = `${WORKER_URL}/photo/${encodeURIComponent(id)}`;
  rememberUrl(id, url);
  return url;
}

/** Remove a Worker URL from the in-memory cache so the next render retries the network. */
export function evictPhotoUrl(id: string): void {
  const cached = urlCache.get(id);
  if (cached && cached.startsWith('blob:')) URL.revokeObjectURL(cached);
  urlCache.delete(id);
}

/**
 * Remove a photo from the *local* cache (in-memory URL + IndexedDB blob).
 *
 * The remote Drive copy is intentionally left in place: when the user removes
 * a photo from the gallery editor and then cancels the modal without saving,
 * we still want the photo recoverable on next load. Orphan remote files are
 * cleaned up via `pruneRemotePhotos` once the trip is actually saved.
 */
export async function deletePhoto(id: string): Promise<void> {
  evictPhotoUrl(id);
  try {
    await del(id, photoStore);
  } catch (e) {
    console.warn('[photoStore] IDB delete failed:', e);
  }
}

/** Best-effort remote delete. Call after a trip save once we know the photo is gone for good. */
export function pruneRemotePhoto(id: string): void {
  fetch(`${WORKER_URL}/photo/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch((e) =>
    console.warn('[photoStore] remote delete failed:', e),
  );
}

/** GC stale local cache entries. Drive remains source of truth. */
export async function pruneOrphanPhotos(referencedIds: Set<string>): Promise<number> {
  const all = await keys(photoStore);
  let removed = 0;
  for (const k of all) {
    const id = String(k);
    if (!referencedIds.has(id)) {
      evictPhotoUrl(id);
      await del(id, photoStore);
      removed++;
    }
  }
  return removed;
}
