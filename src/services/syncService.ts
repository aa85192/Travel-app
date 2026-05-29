/**
 * Cloud Sync Service
 * 透過 Cloudflare Worker + KV 儲存/載入行程資料
 * Worker URL: https://visa-rate.aa85192.workers.dev
 */

import { abortAfter } from '../utils/abortAfter';
import { getAuthHash } from '../components/PasswordGate';

const WORKER_URL = 'https://visa-rate.aa85192.workers.dev';
const CODE_KEY = 'travel-sync-code';

/** 產生 6 碼大寫英數代碼（排除易混淆字元） */
export function generateSyncCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

/** 取得或建立本機同步代碼 */
export function getOrCreateSyncCode(): string {
  let code = localStorage.getItem(CODE_KEY);
  if (!code) {
    code = generateSyncCode();
    localStorage.setItem(CODE_KEY, code);
  }
  return code;
}

/**
 * 取得由密碼雜湊衍生的共享同步代碼。
 * 同一密碼的所有裝置使用相同的 KV bucket，實現自動跨裝置同步。
 */
export function getSharedSyncCode(): string | null {
  const hash = getAuthHash();
  return hash ? `auto_${hash.slice(0, 16)}` : null;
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
