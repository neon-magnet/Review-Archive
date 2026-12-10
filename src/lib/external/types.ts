import type { WorkStatus } from "@/lib/constants";

export type ExternalSource = "tmdb" | "anilist" | "google_books" | "rawg";

export const EXTERNAL_SOURCE_LABELS: Record<ExternalSource, string> = {
  tmdb: "TMDB",
  anilist: "AniList",
  google_books: "Google Books",
  rawg: "RAWG",
};

/** 検索結果（一覧表示用の最小限の情報） */
export type ExternalSearchResult = {
  source: ExternalSource;
  external_id: string;
  category: string;
  title: string;
  original_title: string | null;
  year: number | null;
  cover_image_url: string | null;
  summary: string | null;
};

/** 取り込み用の作品データ */
export type ExternalWork = {
  source: ExternalSource;
  external_id: string;
  external_url: string | null;
  category: string;
  title: string;
  original_title: string | null;
  aliases: string[];
  description: string | null;
  cover_image_url: string | null;
  release_date: string | null;
  status: WorkStatus;
  metadata: Record<string, string | number | string[]>;
  creators: Array<{ name: string; role: string }>;
  tags: string[];
  /** 取り込み時点の外部データ（works.external_data に保存。ユーザー編集値と区別するため） */
  raw: Record<string, unknown>;
};

export type ProviderResult<T> = { ok: true; data: T } | { ok: false; error: string };

export interface ExternalProvider {
  source: ExternalSource;
  /** API キーなどの設定が揃っているか */
  isConfigured(): boolean;
  /** 対応カテゴリ */
  categories: string[];
  search(query: string, category: string): Promise<ExternalSearchResult[]>;
  fetch(id: string, category: string): Promise<ExternalWork | null>;
}
