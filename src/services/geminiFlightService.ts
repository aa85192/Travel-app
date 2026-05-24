/**
 * 用 Gemini + Google Search 查詢真實班機資訊
 */

import type { Flight } from '../config/flights';

interface GeminiFlightInfo {
  airline?: string;
  cabin?: string;
  from?: { code?: string; name?: string };
  to?: { code?: string; name?: string };
  departure?: string;
  arrival?: string;
  duration?: string;
  notFound?: boolean;
}

const cache = new Map<string, Flight>();

function isQuotaExceeded(status: number, message: string): boolean {
  if (status === 429) return true;
  const lower = message.toLowerCase();
  return (
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('resource_exhausted') ||
    lower.includes('too many requests')
  );
}

function isTransientError(status: number, message: string): boolean {
  if (status === 503) return true;
  const lower = message.toLowerCase();
  return (
    lower.includes('high demand') ||
    lower.includes('try again later') ||
    lower.includes('overloaded') ||
    lower.includes('service unavailable') ||
    lower.includes('temporarily')
  );
}

function retryDelayMs(attempt: number, message: string): number {
  const match = message.match(/retry in ([\d.]+)s/i);
  if (match) return Math.min(Math.ceil(parseFloat(match[1])) * 1000, 30_000);
  return Math.min(5_000 * Math.pow(2, attempt), 30_000);
}

const MAX_RETRIES = 2;

export async function fetchFlightByCode(
  code: string,
  date: string,
): Promise<Flight> {
  const normCode = code.trim().toUpperCase().replace(/\s+/g, '');
  if (!normCode) throw new Error('請輸入班機代碼');
  if (!date) throw new Error('請輸入日期');

  const cacheKey = `${normCode}|${date}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    return { ...cached, id: `${normCode}-${date}-${Date.now()}` };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('AI 查詢未啟用：請設定 GEMINI_API_KEY');
  }

  const prompt =
    `透過 Google 搜尋查詢真實航班資訊：班機代碼 ${normCode}，出發日期 ${date}。\n` +
    `只回純 JSON，不要任何說明或 markdown 圍欄。\n` +
    `格式：\n` +
    `{\n` +
    `  "airline": "航空公司中文名稱（找不到中文用官方英文名）",\n` +
    `  "cabin": "經濟艙",\n` +
    `  "from": {"code": "IATA 三字代碼", "name": "起飛機場繁體中文名稱"},\n` +
    `  "to":   {"code": "IATA 三字代碼", "name": "抵達機場繁體中文名稱"},\n` +
    `  "departure": "HH:MM 24小時當地時間",\n` +
    `  "arrival":   "HH:MM 24小時當地時間",\n` +
    `  "duration":  "Xh Ym"\n` +
    `}\n` +
    `若無此班機請回 {"notFound": true}。`;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          tools: [{ google_search: {} }],
          generationConfig: {
            thinkingConfig: { thinkingBudget: 0 },
            temperature: 0.1,
          },
        }),
      },
    );

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const message: string = err?.error?.message ?? `HTTP ${res.status}`;

      if (isQuotaExceeded(res.status, message)) {
        throw new Error('AI 配額已用完，請明天再試');
      }
      if (isTransientError(res.status, message) && attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, retryDelayMs(attempt, message)));
        continue;
      }
      if (isTransientError(res.status, message)) {
        throw new Error('AI 服務目前繁忙，請稍後再試');
      }
      throw new Error(message);
    }

    const data = await res.json();
    const parts: any[] = data?.candidates?.[0]?.content?.parts ?? [];
    const text = parts.map((p) => p?.text ?? '').join('').trim();
    if (!text) throw new Error('AI 回傳空內容');

    const objectMatch = text.match(/\{[\s\S]*\}/);
    const candidate = objectMatch
      ? objectMatch[0]
      : text.replace(/```json?\n?/gi, '').replace(/```/g, '').trim();

    let info: GeminiFlightInfo;
    try {
      info = JSON.parse(candidate);
    } catch {
      throw new Error(`AI 回傳格式有誤：${candidate.slice(0, 120)}`);
    }

    if (info.notFound) {
      throw new Error(`找不到班機 ${normCode}`);
    }
    if (!info.airline || !info.from?.code || !info.to?.code) {
      throw new Error('AI 回傳資料不完整，請再試一次');
    }

    const flight: Flight = {
      id: `${normCode}-${date}-${Date.now()}`,
      flightNumber: normCode,
      date,
      airline: info.airline,
      cabin: info.cabin || '經濟艙',
      direction: '去程',
      from: {
        code: (info.from.code || '').toUpperCase(),
        name: info.from.name || '',
      },
      to: {
        code: (info.to.code || '').toUpperCase(),
        name: info.to.name || '',
      },
      departure: info.departure || '--:--',
      arrival: info.arrival || '--:--',
      duration: info.duration || '',
    };

    cache.set(cacheKey, flight);
    return flight;
  }

  throw new Error('AI 服務目前繁忙，請稍後再試');
}
