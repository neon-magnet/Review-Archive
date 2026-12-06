import type { Database } from "@/types/database";

export type LibraryStatus = Database["public"]["Enums"]["library_status"];
export type WorkStatus = Database["public"]["Enums"]["work_status"];
export type NotificationType = Database["public"]["Enums"]["notification_type"];

/**
 * ジャンル（media_types テーブルと同期）。
 * 新ジャンルを追加する場合は media_types に行を追加し、必要に応じて
 * MEDIA_DETAIL_FIELDS にジャンル固有の項目を定義する。
 */
export const DEFAULT_MEDIA_TYPES = [
  { code: "manga", name: "漫画", name_en: "Manga", progress_unit: "巻" },
  { code: "anime", name: "アニメ", name_en: "Anime", progress_unit: "話" },
  { code: "movie", name: "映画", name_en: "Movie", progress_unit: null },
  { code: "game", name: "ゲーム", name_en: "Game", progress_unit: "時間" },
  { code: "novel", name: "小説", name_en: "Novel", progress_unit: "巻" },
] as const;

export type MediaTypeInfo = {
  code: string;
  name: string;
  name_en: string;
  progress_unit: string | null;
};

export function mediaTypeLabel(code: string, mediaTypes: readonly MediaTypeInfo[] = DEFAULT_MEDIA_TYPES): string {
  return mediaTypes.find((m) => m.code === code)?.name ?? code;
}

/** ジャンル固有情報の入力項目定義 */
export type DetailFieldType = "text" | "number" | "date" | "list";
export type DetailField = {
  key: string;
  label: string;
  type: DetailFieldType;
  unit?: string;
  placeholder?: string;
  max?: number;
};

export const MEDIA_DETAIL_FIELDS: Record<string, DetailField[]> = {
  manga: [
    { key: "publisher", label: "出版社", type: "text" },
    { key: "magazine", label: "掲載誌", type: "text" },
    { key: "volumes", label: "巻数", type: "number", unit: "巻", max: 1000 },
  ],
  anime: [
    { key: "episodes", label: "話数", type: "number", unit: "話", max: 10000 },
    { key: "season", label: "放送シーズン", type: "text", placeholder: "2024年春" },
    { key: "aired_to", label: "放送終了日", type: "date" },
  ],
  movie: [
    { key: "runtime", label: "上映時間", type: "number", unit: "分", max: 1000 },
    { key: "country", label: "製作国", type: "text" },
    { key: "cast", label: "出演者", type: "list", placeholder: "カンマ区切りで入力" },
  ],
  game: [
    { key: "platforms", label: "プラットフォーム", type: "list", placeholder: "PC, PS5, Switch" },
    { key: "game_genre", label: "ゲームジャンル", type: "text", placeholder: "RPG" },
    { key: "play_time", label: "クリア目安時間", type: "number", unit: "時間", max: 10000 },
  ],
  novel: [
    { key: "publisher", label: "出版社", type: "text" },
    { key: "label", label: "レーベル", type: "text" },
    { key: "volumes", label: "巻数", type: "number", unit: "巻", max: 1000 },
    { key: "pages", label: "ページ数", type: "number", unit: "ページ", max: 100000 },
    { key: "isbn", label: "ISBN", type: "text" },
  ],
};

export function detailFieldsFor(mediaType: string): DetailField[] {
  return MEDIA_DETAIL_FIELDS[mediaType] ?? [];
}

/** 制作者の役割 */
export const CREATOR_ROLES: Record<string, string> = {
  author: "作者",
  artist: "作画",
  original: "原作",
  director: "監督",
  studio: "制作会社",
  writer: "脚本",
  composer: "音楽",
  cast: "出演",
  developer: "開発",
  publisher: "発売元",
};

export const DEFAULT_CREATOR_ROLE: Record<string, string> = {
  manga: "author",
  anime: "director",
  movie: "director",
  game: "developer",
  novel: "author",
};

export function creatorRoleLabel(role: string): string {
  return CREATOR_ROLES[role] ?? role;
}

export const WORK_STATUS_LABELS: Record<WorkStatus, string> = {
  completed: "完結",
  ongoing: "連載・放送中",
  unknown: "不明",
};

export const LIBRARY_STATUS_LABELS: Record<LibraryStatus, string> = {
  planned: "気になる",
  in_progress: "視聴・読書・プレイ中",
  completed: "完了",
  on_hold: "中断",
  dropped: "断念",
};

export const LIBRARY_STATUS_SHORT: Record<LibraryStatus, string> = {
  planned: "気になる",
  in_progress: "進行中",
  completed: "完了",
  on_hold: "中断",
  dropped: "断念",
};

export const LIBRARY_STATUSES = Object.keys(LIBRARY_STATUS_LABELS) as LibraryStatus[];
export const WORK_STATUSES = Object.keys(WORK_STATUS_LABELS) as WorkStatus[];

export const WORK_SORTS = {
  newest: "新着順",
  release: "公開日順",
  rating: "評価順",
  popular: "人気順",
  title: "タイトル順",
} as const;
export type WorkSort = keyof typeof WORK_SORTS;

export const PAGE_SIZE = 24;
