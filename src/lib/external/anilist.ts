import "server-only";
import { ExternalApiError, fetchJson, httpsUrl, normalizeDate, stripHtml } from "./http";
import type { ExternalProvider, ExternalSearchResult, ExternalWork } from "./types";

/**
 * AniList GraphQL API（アニメ・漫画）。https://docs.anilist.co/
 * 公開データの参照に API キーは不要（レート制限: 毎分 90 リクエスト程度）。
 */
const ENDPOINT = "https://graphql.anilist.co";

type AniDate = { year: number | null; month: number | null; day: number | null } | null;
type AniMedia = {
  id: number;
  siteUrl?: string;
  title: { native: string | null; romaji: string | null; english: string | null };
  synonyms?: string[];
  description?: string | null;
  coverImage?: { large: string | null } | null;
  startDate?: AniDate;
  endDate?: AniDate;
  status?: string | null;
  episodes?: number | null;
  volumes?: number | null;
  season?: string | null;
  seasonYear?: number | null;
  genres?: string[];
  format?: string | null;
  studios?: { nodes: Array<{ name: string; isAnimationStudio: boolean }> } | null;
  staff?: { edges: Array<{ role: string; node: { name: { full: string | null; native: string | null } } }> } | null;
};

const FIELDS = `id siteUrl title { native romaji english } synonyms description(asHtml: false)
  coverImage { large } startDate { year month day } endDate { year month day } status episodes volumes
  season seasonYear genres format`;

const SEASON_JA: Record<string, string> = { WINTER: "冬", SPRING: "春", SUMMER: "夏", FALL: "秋" };

function toDate(d: AniDate): string | null {
  if (!d?.year) return null;
  return normalizeDate(`${d.year}-${d.month ?? 1}-${d.day ?? 1}`);
}

function typeOf(category: string): "ANIME" | "MANGA" | null {
  if (category === "anime") return "ANIME";
  if (category === "manga") return "MANGA";
  return null;
}

async function gql<T>(query: string, variables: Record<string, unknown>, cacheKey: string): Promise<T> {
  const res = await fetchJson<{ data: T; errors?: Array<{ message: string }> }>(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
    cacheKey,
  });
  if (res.errors?.length) throw new ExternalApiError(res.errors[0].message);
  return res.data;
}

export function mapAniListSearch(m: AniMedia, category: string): ExternalSearchResult {
  const title = m.title.native ?? m.title.romaji ?? m.title.english ?? `AniList #${m.id}`;
  return {
    source: "anilist",
    external_id: String(m.id),
    category,
    title,
    original_title: m.title.romaji && m.title.romaji !== title ? m.title.romaji : null,
    year: m.startDate?.year ?? null,
    cover_image_url: m.coverImage?.large ?? null,
    summary: stripHtml(m.description, 200),
  };
}

export function mapAniListMedia(m: AniMedia, category: string): ExternalWork {
  const title = m.title.native ?? m.title.romaji ?? m.title.english ?? `AniList #${m.id}`;
  const aliases = [m.title.romaji, m.title.english, ...(m.synonyms ?? [])]
    .filter((a): a is string => Boolean(a) && a !== title)
    .filter((a, i, arr) => arr.indexOf(a) === i)
    .slice(0, 10);
  const metadata: ExternalWork["metadata"] = {};
  if (category === "anime") {
    if (m.episodes) metadata.episodes = m.episodes;
    if (m.season && m.seasonYear) metadata.season = `${m.seasonYear}年${SEASON_JA[m.season] ?? ""}`;
    const from = toDate(m.startDate ?? null);
    const to = toDate(m.endDate ?? null);
    if (from) metadata.aired_from = from;
    if (to) metadata.aired_to = to;
  } else {
    if (m.volumes) metadata.volumes = m.volumes;
    metadata.serialization =
      m.status === "FINISHED" ? "completed" : m.status === "RELEASING" ? "ongoing" : m.status === "HIATUS" ? "hiatus" : "unknown";
  }
  const creators: ExternalWork["creators"] = [];
  for (const s of m.studios?.nodes ?? []) if (s.isAnimationStudio) creators.push({ name: s.name, role: "studio" });
  for (const e of m.staff?.edges ?? []) {
    const name = e.node.name.native ?? e.node.name.full;
    if (!name) continue;
    if (/^Director$/i.test(e.role)) creators.push({ name, role: "director" });
    else if (/^Original Creator$/i.test(e.role)) creators.push({ name, role: "original" });
    else if (/^Story( & Art)?$/i.test(e.role)) creators.push({ name, role: "author" });
    else if (/^Art$/i.test(e.role)) creators.push({ name, role: "artist" });
  }
  return {
    source: "anilist",
    external_id: String(m.id),
    external_url: m.siteUrl ?? `https://anilist.co/${category}/${m.id}`,
    category,
    title,
    original_title: m.title.romaji && m.title.romaji !== title ? m.title.romaji : null,
    aliases,
    description: stripHtml(m.description),
    cover_image_url: httpsUrl(m.coverImage?.large),
    release_date: toDate(m.startDate ?? null),
    status: m.status === "FINISHED" ? "completed" : m.status === "RELEASING" ? "ongoing" : "unknown",
    metadata,
    creators: creators.slice(0, 10),
    tags: (m.genres ?? []).slice(0, 8),
    raw: { id: m.id, title: m.title, format: m.format, status: m.status, startDate: m.startDate },
  };
}

export const aniListProvider: ExternalProvider = {
  source: "anilist",
  categories: ["anime", "manga"],
  isConfigured: () => true,
  async search(query, category) {
    const type = typeOf(category);
    if (!type) return [];
    const data = await gql<{ Page: { media: AniMedia[] } }>(
      `query ($q: String, $type: MediaType) { Page(perPage: 10) { media(search: $q, type: $type, isAdult: false) { ${FIELDS} } } }`,
      { q: query, type },
      `anilist:search:${type}:${query}`,
    );
    return (data.Page?.media ?? []).map((m) => mapAniListSearch(m, category));
  },
  async fetch(id, category) {
    const type = typeOf(category);
    if (!type || !/^\d{1,10}$/.test(id)) return null;
    const data = await gql<{ Media: AniMedia | null }>(
      `query ($id: Int, $type: MediaType) { Media(id: $id, type: $type) { ${FIELDS}
         studios { nodes { name isAnimationStudio } }
         staff(perPage: 15) { edges { role node { name { full native } } } } } }`,
      { id: Number(id), type },
      `anilist:media:${type}:${id}`,
    );
    return data.Media ? mapAniListMedia(data.Media, category) : null;
  },
};
