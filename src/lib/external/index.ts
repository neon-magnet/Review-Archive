import "server-only";
import { aniListProvider } from "./anilist";
import { googleBooksProvider } from "./google-books";
import { ExternalApiError } from "./http";
import { rawgProvider } from "./rawg";
import { tmdbProvider } from "./tmdb";
import { EXTERNAL_SOURCE_LABELS, type ExternalProvider, type ExternalSearchResult, type ExternalSource, type ExternalWork } from "./types";

export * from "./types";

const PROVIDERS: ExternalProvider[] = [tmdbProvider, aniListProvider, googleBooksProvider, rawgProvider];

export function providersFor(category: string): ExternalProvider[] {
  return PROVIDERS.filter((p) => p.categories.includes(category));
}

export type ProviderStatus = { source: ExternalSource; label: string; configured: boolean; error?: string };

/**
 * カテゴリに対応するすべての外部 API で検索する。
 * 一部の API が失敗しても他の結果は返す（失敗はエラー情報として返し、アプリは停止しない）。
 */
export async function searchExternal(
  category: string,
  query: string,
): Promise<{ results: ExternalSearchResult[]; providers: ProviderStatus[] }> {
  const providers = providersFor(category);
  const settled = await Promise.all(
    providers.map(async (p): Promise<{ status: ProviderStatus; results: ExternalSearchResult[] }> => {
      const status: ProviderStatus = { source: p.source, label: EXTERNAL_SOURCE_LABELS[p.source], configured: p.isConfigured() };
      if (!status.configured) return { status: { ...status, error: "API キーが未設定です" }, results: [] };
      try {
        return { status, results: await p.search(query, category) };
      } catch (e) {
        const message = e instanceof ExternalApiError ? e.message : "検索に失敗しました";
        console.warn(`[external] ${p.source} search failed:`, e instanceof Error ? e.message : e);
        return { status: { ...status, error: message }, results: [] };
      }
    }),
  );
  return { results: settled.flatMap((s) => s.results), providers: settled.map((s) => s.status) };
}

export async function fetchExternalWork(
  source: ExternalSource,
  id: string,
  category: string,
): Promise<{ ok: true; work: ExternalWork } | { ok: false; error: string }> {
  const provider = PROVIDERS.find((p) => p.source === source);
  if (!provider || !provider.categories.includes(category)) return { ok: false, error: "このカテゴリには対応していません" };
  if (!provider.isConfigured()) return { ok: false, error: `${EXTERNAL_SOURCE_LABELS[source]} の API キーが未設定です` };
  try {
    const work = await provider.fetch(id, category);
    if (!work) return { ok: false, error: "外部データが見つかりませんでした" };
    return { ok: true, work };
  } catch (e) {
    const message = e instanceof ExternalApiError ? e.message : "外部 API からの取得に失敗しました";
    return { ok: false, error: `${EXTERNAL_SOURCE_LABELS[source]}: ${message}。手動で登録することもできます` };
  }
}
