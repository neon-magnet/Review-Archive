import "server-only";
import { fetchJson, httpsUrl, normalizeDate, stripHtml, yearOf } from "./http";
import type { ExternalProvider, ExternalSearchResult, ExternalWork } from "./types";

/**
 * RAWG Video Games Database API（ゲーム）。https://rawg.io/apidocs
 * RAWG_API_KEY が必須。利用規約により RAWG へのリンク（出典表示）が必要（作品ページに表示）。
 */
const BASE = "https://api.rawg.io/api";

type RawgGame = {
  id: number;
  slug: string;
  name: string;
  name_original?: string;
  description?: string;
  description_raw?: string;
  released?: string | null;
  tba?: boolean;
  background_image?: string | null;
  platforms?: Array<{ platform: { name: string } }> | null;
  genres?: Array<{ name: string }>;
  developers?: Array<{ name: string }>;
  publishers?: Array<{ name: string }>;
  playtime?: number;
  tags?: Array<{ name: string; language: string }>;
};

function key(): string | null {
  return process.env.RAWG_API_KEY || null;
}

export function mapRawgSearch(g: RawgGame): ExternalSearchResult {
  return {
    source: "rawg",
    external_id: String(g.id),
    category: "game",
    title: g.name,
    original_title: null,
    year: yearOf(g.released),
    cover_image_url: httpsUrl(g.background_image),
    summary: (g.platforms ?? []).map((p) => p.platform.name).slice(0, 5).join(", ") || null,
  };
}

export function mapRawgGame(g: RawgGame): ExternalWork {
  const metadata: ExternalWork["metadata"] = {};
  const platforms = (g.platforms ?? []).map((p) => p.platform.name);
  if (platforms.length) metadata.platforms = platforms.slice(0, 15);
  if (g.playtime) metadata.play_time = g.playtime;
  return {
    source: "rawg",
    external_id: String(g.id),
    external_url: `https://rawg.io/games/${g.slug}`,
    category: "game",
    title: g.name,
    original_title: g.name_original && g.name_original !== g.name ? g.name_original : null,
    aliases: [],
    description: stripHtml(g.description_raw ?? g.description),
    cover_image_url: httpsUrl(g.background_image),
    release_date: normalizeDate(g.released),
    status: g.tba ? "unknown" : "completed",
    metadata,
    creators: [
      ...(g.developers ?? []).slice(0, 3).map((d) => ({ name: d.name, role: "developer" })),
      ...(g.publishers ?? []).slice(0, 3).map((p) => ({ name: p.name, role: "publisher" })),
    ],
    tags: (g.genres ?? []).map((x) => x.name).slice(0, 8),
    raw: { id: g.id, slug: g.slug, name: g.name, released: g.released },
  };
}

export const rawgProvider: ExternalProvider = {
  source: "rawg",
  categories: ["game"],
  isConfigured: () => key() !== null,
  async search(query) {
    const k = key();
    if (!k) return [];
    const data = await fetchJson<{ results: RawgGame[] }>(
      `${BASE}/games?page_size=10&search=${encodeURIComponent(query)}&key=${encodeURIComponent(k)}`,
      { cacheKey: `rawg:search:${query}` },
    );
    return (data.results ?? []).map(mapRawgSearch);
  },
  async fetch(id) {
    const k = key();
    if (!k || !/^\d{1,10}$/.test(id)) return null;
    const g = await fetchJson<RawgGame>(`${BASE}/games/${id}?key=${encodeURIComponent(k)}`, { cacheKey: `rawg:game:${id}` });
    return mapRawgGame(g);
  },
};
