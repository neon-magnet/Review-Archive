import "server-only";
import { fetchJson, httpsUrl, normalizeDate, stripHtml, yearOf } from "./http";
import type { ExternalProvider, ExternalSearchResult, ExternalWork } from "./types";

/**
 * TMDB（映画）。https://developer.themoviedb.org/
 * 利用規約により「This product uses the TMDB API but is not endorsed or certified by TMDB.」の表記が必要（フッターに表示）。
 * TMDB_READ_ACCESS_TOKEN（v4 トークン）または TMDB_API_KEY（v3 キー）を環境変数に設定する。
 */
const BASE = "https://api.themoviedb.org/3";
const IMAGE_BASE = "https://image.tmdb.org/t/p/w500";

type TmdbMovie = {
  id: number;
  title: string;
  original_title?: string;
  overview?: string;
  poster_path?: string | null;
  release_date?: string;
  runtime?: number | null;
  status?: string;
  genres?: Array<{ id: number; name: string }>;
  production_countries?: Array<{ iso_3166_1: string; name: string }>;
  credits?: {
    cast?: Array<{ name: string; order: number }>;
    crew?: Array<{ name: string; job: string }>;
  };
};

function auth(): { headers: Record<string, string>; query: string } | null {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (token) return { headers: { Authorization: `Bearer ${token}` }, query: "" };
  const key = process.env.TMDB_API_KEY;
  if (key) return { headers: {}, query: `&api_key=${encodeURIComponent(key)}` };
  return null;
}

export function mapTmdbSearch(m: TmdbMovie): ExternalSearchResult {
  return {
    source: "tmdb",
    external_id: String(m.id),
    category: "movie",
    title: m.title,
    original_title: m.original_title && m.original_title !== m.title ? m.original_title : null,
    year: yearOf(m.release_date),
    cover_image_url: m.poster_path ? `${IMAGE_BASE}${m.poster_path}` : null,
    summary: stripHtml(m.overview, 200),
  };
}

export function mapTmdbMovie(m: TmdbMovie): ExternalWork {
  const directors = (m.credits?.crew ?? []).filter((c) => c.job === "Director").map((c) => c.name);
  const writers = (m.credits?.crew ?? []).filter((c) => c.job === "Screenplay" || c.job === "Writer").map((c) => c.name);
  const composers = (m.credits?.crew ?? []).filter((c) => c.job === "Original Music Composer").map((c) => c.name);
  const cast = [...(m.credits?.cast ?? [])].sort((a, b) => a.order - b.order).slice(0, 8).map((c) => c.name);
  const metadata: ExternalWork["metadata"] = {};
  if (m.runtime) metadata.runtime = m.runtime;
  if (m.production_countries?.length) metadata.country = m.production_countries.map((c) => c.name).join(", ");
  if (cast.length) metadata.cast = cast;
  return {
    source: "tmdb",
    external_id: String(m.id),
    external_url: `https://www.themoviedb.org/movie/${m.id}`,
    category: "movie",
    title: m.title,
    original_title: m.original_title && m.original_title !== m.title ? m.original_title : null,
    aliases: [],
    description: stripHtml(m.overview),
    cover_image_url: httpsUrl(m.poster_path ? `${IMAGE_BASE}${m.poster_path}` : null),
    release_date: normalizeDate(m.release_date),
    status: m.status === "Released" ? "completed" : "unknown",
    metadata,
    creators: [
      ...directors.slice(0, 3).map((name) => ({ name, role: "director" })),
      ...writers.slice(0, 3).map((name) => ({ name, role: "writer" })),
      ...composers.slice(0, 2).map((name) => ({ name, role: "composer" })),
    ],
    tags: (m.genres ?? []).map((g) => g.name).slice(0, 8),
    raw: { id: m.id, title: m.title, original_title: m.original_title, release_date: m.release_date, runtime: m.runtime },
  };
}

export const tmdbProvider: ExternalProvider = {
  source: "tmdb",
  categories: ["movie"],
  isConfigured: () => auth() !== null,
  async search(query) {
    const a = auth();
    if (!a) return [];
    const data = await fetchJson<{ results: TmdbMovie[] }>(
      `${BASE}/search/movie?language=ja-JP&include_adult=false&query=${encodeURIComponent(query)}${a.query}`,
      { headers: a.headers, cacheKey: `tmdb:search:${query}` },
    );
    return (data.results ?? []).slice(0, 10).map(mapTmdbSearch);
  },
  async fetch(id) {
    const a = auth();
    if (!a || !/^\d{1,10}$/.test(id)) return null;
    const m = await fetchJson<TmdbMovie>(
      `${BASE}/movie/${id}?language=ja-JP&append_to_response=credits${a.query}`,
      { headers: a.headers, cacheKey: `tmdb:movie:${id}` },
    );
    return mapTmdbMovie(m);
  },
};
