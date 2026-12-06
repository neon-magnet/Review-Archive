import "server-only";
import { TtlCache } from "./cache";

/** 外部 API 呼び出しの結果を短時間メモリにキャッシュする（同じ検索の連打で API 制限に達しないように） */
const responseCache = new TtlCache<unknown>({ ttlMs: 10 * 60 * 1000, maxEntries: 500 });

export class ExternalApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

/**
 * JSON を取得する。タイムアウト付き。
 * cacheKey には API キーを含めないこと（URL をそのままキーにしない）。
 */
export async function fetchJson<T>(
  url: string,
  init: RequestInit & { cacheKey: string; timeoutMs?: number },
): Promise<T> {
  const cached = responseCache.get(init.cacheKey);
  if (cached !== undefined) return cached as T;

  const { cacheKey, timeoutMs = 8000, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: "application/json", ...(rest.headers ?? {}) },
      // Next.js のデータキャッシュも併用（1 時間）
      next: { revalidate: 3600 },
    });
  } catch (e) {
    const reason = e instanceof Error && e.name === "TimeoutError" ? "タイムアウトしました" : "接続できませんでした";
    throw new ExternalApiError(reason);
  }
  if (res.status === 429) throw new ExternalApiError("API の利用上限に達しました", 429);
  if (res.status === 401 || res.status === 403) throw new ExternalApiError("API キーが無効です", res.status);
  if (!res.ok) throw new ExternalApiError(`API エラー (${res.status})`, res.status);
  const json = (await res.json()) as T;
  responseCache.set(cacheKey, json);
  return json;
}

export function yearOf(date: string | null | undefined): number | null {
  if (!date) return null;
  const y = Number.parseInt(date.slice(0, 4), 10);
  return Number.isFinite(y) && y > 1000 ? y : null;
}

/** "2020" / "2020-05" / "2020-05-01" → "YYYY-MM-DD"（不完全な日付は 1 日 / 1 月で補完） */
export function normalizeDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const m = /^(\d{4})(?:-(\d{1,2}))?(?:-(\d{1,2}))?/.exec(value.trim());
  if (!m) return null;
  const [, y, mo = "1", d = "1"] = m;
  const iso = `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso ? null : iso;
}

/** HTML タグを除去して素のテキストにする（外部 API の説明文は HTML を含むことがある） */
export function stripHtml(value: string | null | undefined, max = 5000): string | null {
  if (!value) return null;
  const text = value
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text ? text.slice(0, max) : null;
}

export function httpsUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const url = value.replace(/^http:\/\//, "https://");
  return /^https:\/\/\S+$/.test(url) && url.length <= 1000 ? url : null;
}
