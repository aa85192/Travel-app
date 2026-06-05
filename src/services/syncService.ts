/**
 * Cloud Sync Service
 * 透過 Cloudflare Worker + KV 儲存/載入行程資料
 * Worker URL: https://visa-rate.aa85192.workers.dev
 */

import { abortAfter } from '../utils/abortAfter';
import { getAuthHash } from '../components/PasswordGate';

const WORKER_URL = 'https://visa-rate.aa85192.workers.dev';
/** 使用者「加入」旅伴共享代碼時才會寫入；存在時優先採用，讓雙方持續同步同一個 bucket。 */
const JOIN_KEY = 'travel-sync-join';
/** 未登入時的隨機代碼後備（正常情況下密碼閘門會先攔截，不會用到）。 */
const FALLBACK_KEY = 'travel-sync-code';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** 產生 6 碼大寫英數代碼（排除易混淆字元） */
export function generateSyncCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

/**
 * 由密碼雜湊「確定性」地衍生 6 碼大寫英數代碼。
 * 同一密碼在任何裝置都會算出相同代碼，因此能自動匯聚到同一個 KV bucket。
 * 必須是 [A-Z0-9]{6} —— Worker 的 GET 路由只接受 [A-Z0-9]{4,10}，
 * 舊版的 `auto_<hash>`（含底線、長度 21）永遠無法被讀回，導致同步完全失效。
 */
function deriveSyncCode(hash: string): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    const byte = parseInt(hash.slice(i * 2, i * 2 + 2), 16);
    code += CODE_CHARS[(Number.isNaN(byte) ? i : byte) % CODE_CHARS.length];
  }
  return code;
}

/**
 * 取得這台裝置實際使用的同步代碼。自動同步、手動儲存、UI 顯示全部共用這一個代碼，
 * 確保畫面上看到的代碼就是資料真正存放的位置。
 * - 若曾經以代碼「加入」旅伴行程 → 優先使用該共享代碼。
 * - 否則由登入密碼雜湊衍生 → 同密碼的所有裝置自動匯聚。
 */
export function getOrCreateSyncCode(): string {
  const joined = localStorage.getItem(JOIN_KEY);
  if (joined) return joined;

  const hash = getAuthHash();
  if (hash) return deriveSyncCode(hash);

  // 未登入後備：保留一組隨機代碼
  let code = localStorage.getItem(FALLBACK_KEY);
  if (!code) {
    code = generateSyncCode();
    localStorage.setItem(FALLBACK_KEY, code);
  }
  return code;
}

/**
 * 記住以代碼加入的旅伴 bucket，使之後的自動同步都推送／拉取到同一個共享 bucket。
 * 在成功用代碼載入行程後呼叫。
 */
export function setSyncCode(code: string): void {
  localStorage.setItem(JOIN_KEY, code.toUpperCase().trim());
}

/**
 * 取得共享同步代碼。與 {@link getOrCreateSyncCode} 同源，
 * 讓自動同步與手動分享使用完全相同的代碼。
 */
export function getSharedSyncCode(): string | null {
  return getOrCreateSyncCode();
}

/** 儲存行程到雲端，回傳代碼（成功）或 null（失敗） */
export async function saveTrip(tripData: object): Promise<string | null> {
  const code = getOrCreateSyncCode();
  try {
    const res = await fetch(`${WORKER_URL}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, data: tripData }),
      signal: abortAfter(8000),
    });
    if (!res.ok) return null;
    return code;
  } catch {
    return null;
  }
}

/** 從雲端載入行程，回傳 trip 資料或 null */
export async function loadTrip(code: string): Promise<object | null> {
  try {
    const res = await fetch(`${WORKER_URL}/sync/${code.toUpperCase().trim()}`, {
      signal: abortAfter(8000),
    });
    if (!res.ok) return null;
    const result = await res.json();
    return result.data ?? null;
  } catch {
    return null;
  }
}

// Debounce timer for auto-push
let pushTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * 自動推送：debounce 3 秒後上傳行程到共享 KV bucket。
 * 每次行程變更後呼叫，確保雲端始終是最新狀態。
 */
export function scheduleAutoSync(tripData: object): void {
  const code = getSharedSyncCode();
  if (!code) return;

  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    fetch(`${WORKER_URL}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, data: tripData }),
      signal: abortAfter(10000),
    }).catch(() => {});
  }, 3000);
}

/**
 * 自動拉取：從共享 KV bucket 取得行程，僅在遠端比本地新時才回傳。
 * 若遠端不比本地新，或發生錯誤，回傳 null。
 */
export async function autoSyncPull(
  localUpdatedAt: number | undefined,
): Promise<object | null> {
  const code = getSharedSyncCode();
  if (!code) return null;
  try {
    const res = await fetch(`${WORKER_URL}/sync/${code}`, {
      signal: abortAfter(6000),
    });
    if (!res.ok) return null;
    const result = await res.json();
    const remoteTrip = result.data;
    if (!remoteTrip) return null;
    const remoteUpdatedAt: number = (remoteTrip as Record<string, unknown>).updatedAt as number ?? 0;
    const localTs = localUpdatedAt ?? 0;
    if (remoteUpdatedAt > localTs) return remoteTrip;
    return null;
  } catch {
    return null;
  }
}
