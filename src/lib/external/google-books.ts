import "server-only";
import { fetchJson, httpsUrl, normalizeDate, stripHtml, yearOf } from "./http";
import type { ExternalProvider, ExternalSearchResult, ExternalWork } from "./types";

/**
 * Google Books API（小説・漫画の単行本）。https://developers.google.com/books
 * GOOGLE_BOOKS_API_KEY は任意（未設定でも動作するが、共有の上限に達しやすい）。
 */
const BASE = "https://www.googleapis.com/books/v1/volumes";

type Volume = {
  id: string;
  volumeInfo: {
    title: string;
    subtitle?: string;
    authors?: string[];
    publisher?: string;
    publishedDate?: string;
    description?: string;
    pageCount?: number;
    categories?: string[];
    imageLinks?: { thumbnail?: string; smallThumbnail?: string };
    industryIdentifiers?: Array<{ type: string; identifier: string }>;
    canonicalVolumeLink?: string;
    infoLink?: string;
  };
};

function keyParam(): string {
  const key = process.env.GOOGLE_BOOKS_API_KEY;
  return key ? `&key=${encodeURIComponent(key)}` : "";
}

export function mapGoogleBooksSearch(v: Volume, category: string): ExternalSearchResult {
  const info = v.volumeInfo;
  return {
    source: "google_books",
    external_id: v.id,
    category,
    title: info.subtitle ? `${info.title} ${info.subtitle}` : info.title,
    original_title: null,
    year: yearOf(info.publishedDate),
    cover_image_url: httpsUrl(info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail),
    summary: [info.authors?.join(", "), stripHtml(info.description, 160)].filter(Boolean).join(" / ") || null,
  };
}

export function mapGoogleBooksVolume(v: Volume, category: string): ExternalWork {
  const info = v.volumeInfo;
  const isbn =
    info.industryIdentifiers?.find((i) => i.type === "ISBN_13")?.identifier ??
    info.industryIdentifiers?.find((i) => i.type === "ISBN_10")?.identifier;
  const metadata: ExternalWork["metadata"] = {};
  if (info.publisher) metadata.publisher = info.publisher;
  if (info.pageCount && category === "novel") metadata.pages = info.pageCount;
  if (isbn && category === "novel") metadata.isbn = isbn;
  return {
    source: "google_books",
    external_id: v.id,
    external_url: httpsUrl(info.canonicalVolumeLink ?? info.infoLink),
    category,
    title: info.subtitle ? `${info.title} ${info.subtitle}` : info.title,
    original_title: null,
    aliases: [],
    description: stripHtml(info.description),
    cover_image_url: httpsUrl(info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail),
    release_date: normalizeDate(info.publishedDate),
    status: "completed",
    metadata,
    creators: (info.authors ?? []).slice(0, 5).map((name) => ({ name, role: "author" })),
    tags: (info.categories ?? []).slice(0, 5),
    raw: { id: v.id, title: info.title, authors: info.authors, publishedDate: info.publishedDate, isbn },
  };
}

export const googleBooksProvider: ExternalProvider = {
  source: "google_books",
  categories: ["novel", "manga"],
  isConfigured: () => true,
  async search(query, category) {
    const data = await fetchJson<{ items?: Volume[] }>(
      `${BASE}?q=${encodeURIComponent(query)}&maxResults=10&printType=books&langRestrict=ja${keyParam()}`,
      { cacheKey: `gbooks:search:${query}` },
    );
    return (data.items ?? []).map((v) => mapGoogleBooksSearch(v, category));
  },
  async fetch(id, category) {
    if (!/^[A-Za-z0-9_-]{4,40}$/.test(id)) return null;
    const v = await fetchJson<Volume>(`${BASE}/${id}?${keyParam().slice(1)}`, { cacheKey: `gbooks:volume:${id}` });
    return mapGoogleBooksVolume(v, category);
  },
};
