import type { Database } from "@/types/database";

export type LibraryStatus = Database["public"]["Enums"]["library_status"];
export type WorkStatus = Database["public"]["Enums"]["work_status"];
export type ReviewStatus = Database["public"]["Enums"]["review_status"];
export type NotificationType = Database["public"]["Enums"]["notification_type"];
export type ReportTarget = Database["public"]["Enums"]["report_target"];

/**
 * カテゴリ（categories テーブルと同期）。
 * 新カテゴリ（ドラマ等）を追加する場合は categories に行を追加し、必要に応じて
 * CATEGORY_DETAIL_FIELDS にカテゴリ固有の項目を定義する。
 */
export type CategoryInfo = {
  code: string;
  name: string;
  name_en: string;
  progress_unit: string | null;
  status_labels: Partial<Record<LibraryStatus, string>>;
};

export const DEFAULT_CATEGORIES: readonly CategoryInfo[] = [
  {
    code: "manga", name: "漫画", name_en: "Manga", progress_unit: "巻",
    status_labels: { planned: "未読", in_progress: "読書中", completed: "読了", on_hold: "中断", replanned: "再読予定", dropped: "断念" },
  },
  {
    code: "anime", name: "アニメ", name_en: "Anime", progress_unit: "話",
    status_labels: { planned: "未視聴", in_progress: "視聴中", completed: "視聴済み", on_hold: "中断", replanned: "再視聴予定", dropped: "断念" },
  },
  {
    code: "movie", name: "映画", name_en: "Movie", progress_unit: null,
    status_labels: { planned: "未視聴", in_progress: "視聴中", completed: "視聴済み", on_hold: "中断", replanned: "再鑑賞予定", dropped: "断念" },
  },
  {
    code: "game", name: "ゲーム", name_en: "Game", progress_unit: "時間",
    status_labels: { planned: "未プレイ", in_progress: "プレイ中", completed: "クリア済み", on_hold: "中断", replanned: "再プレイ予定", dropped: "断念" },
  },
  {
    code: "novel", name: "小説", name_en: "Novel", progress_unit: "ページ",
    status_labels: { planned: "未読", in_progress: "読書中", completed: "読了", on_hold: "中断", replanned: "再読予定", dropped: "断念" },
  },
];

export function categoryLabel(code: string, categories: readonly CategoryInfo[] = DEFAULT_CATEGORIES): string {
  return categories.find((c) => c.code === code)?.name ?? code;
}

/** カテゴリ別のライブラリステータス表示名（未定義なら汎用ラベル） */
export function libraryStatusLabel(
  status: LibraryStatus,
  category?: string | null,
  categories: readonly CategoryInfo[] = DEFAULT_CATEGORIES,
): string {
  const label = category ? categories.find((c) => c.code === category)?.status_labels[status] : undefined;
  return label ?? LIBRARY_STATUS_LABELS[status];
}

/** カテゴリ固有情報（works.metadata）の入力項目定義 */
export type DetailFieldType = "text" | "number" | "date" | "list" | "select";
export type DetailField = {
  key: string;
  label: string;
  type: DetailFieldType;
  unit?: string;
  placeholder?: string;
  max?: number;
  options?: Record<string, string>;
};

export const SERIALIZATION_LABELS: Record<string, string> = {
  ongoing: "連載中",
  completed: "完結",
  hiatus: "休載中",
  unknown: "不明",
};

export const CATEGORY_DETAIL_FIELDS: Record<string, DetailField[]> = {
  manga: [
    { key: "publisher", label: "出版社", type: "text" },
    { key: "magazine", label: "掲載誌", type: "text" },
    { key: "volumes", label: "巻数", type: "number", unit: "巻", max: 1000 },
    { key: "serialization", label: "連載状態", type: "select", options: SERIALIZATION_LABELS },
  ],
  anime: [
    { key: "episodes", label: "話数", type: "number", unit: "話", max: 10000 },
    { key: "season", label: "放送シーズン", type: "text", placeholder: "2024年春" },
    { key: "aired_from", label: "放送開始日", type: "date" },
    { key: "aired_to", label: "放送終了日", type: "date" },
  ],
  movie: [
    { key: "runtime", label: "上映時間", type: "number", unit: "分", max: 1000 },
    { key: "country", label: "製作国", type: "text" },
    { key: "cast", label: "出演者", type: "list", placeholder: "カンマ区切りで入力" },
  ],
  game: [
    { key: "platforms", label: "対応プラットフォーム", type: "list", placeholder: "PC, PS5, Switch" },
    { key: "players", label: "プレイ人数", type: "text", placeholder: "1〜4人" },
    { key: "play_time", label: "クリア目安時間", type: "number", unit: "時間", max: 10000 },
  ],
  novel: [
    { key: "publisher", label: "出版社", type: "text" },
    { key: "pages", label: "ページ数", type: "number", unit: "ページ", max: 100000 },
    { key: "series", label: "シリーズ情報", type: "text", placeholder: "〇〇シリーズ 第2作" },
    { key: "isbn", label: "ISBN", type: "text" },
  ],
};

export function detailFieldsFor(category: string): DetailField[] {
  return CATEGORY_DETAIL_FIELDS[category] ?? [];
}

/** 制作者の役割 */
export const CREATOR_ROLES: Record<string, string> = {
  author: "著者・作者",
  artist: "作画・イラスト",
  original: "原作",
  director: "監督",
  studio: "制作会社",
  writer: "脚本",
  composer: "音楽",
  cast: "出演",
  developer: "開発会社",
  publisher: "発売元",
};

/** カテゴリごとの制作者入力の初期行 */
export const DEFAULT_CREATOR_ROLES: Record<string, string[]> = {
  manga: ["author"],
  anime: ["director", "studio"],
  movie: ["director"],
  game: ["developer", "publisher"],
  novel: ["author"],
};

export function creatorRoleLabel(role: string): string {
  return CREATOR_ROLES[role] ?? role;
}

export const WORK_STATUS_LABELS: Record<WorkStatus, string> = {
  completed: "完結・発売済み",
  ongoing: "連載・放送・配信中",
  unknown: "不明",
};

export const LIBRARY_STATUS_LABELS: Record<LibraryStatus, string> = {
  planned: "未〜（気になる）",
  in_progress: "〜中",
  completed: "〜済み",
  on_hold: "中断",
  replanned: "再鑑賞予定",
  dropped: "断念",
};

export const LIBRARY_STATUSES: LibraryStatus[] = ["planned", "in_progress", "completed", "on_hold", "replanned", "dropped"];
export const WORK_STATUSES = Object.keys(WORK_STATUS_LABELS) as WorkStatus[];

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  published: "公開",
  private: "非公開（自分のみ）",
  draft: "下書き",
};

export const GAME_CLEAR_STATUS: Record<string, string> = {
  not_cleared: "未クリア",
  cleared: "クリア",
  all_clear: "やり込み・完全クリア",
};

export const WORK_SORTS = {
  relevance: "関連度順",
  popular: "人気順",
  rating: "評価順",
  newest: "新しい作品順",
  added: "登録が新しい順",
  title: "タイトル順",
} as const;
export type WorkSort = keyof typeof WORK_SORTS;

/** 検索語の有無で既定の並び順を決める（検索時は関連度順） */
export function defaultWorkSort(q?: string | null): WorkSort {
  return q && q.trim() ? "relevance" : "popular";
}

export function resolveWorkSort(raw: string | null | undefined, q?: string | null): WorkSort {
  const fallback = defaultWorkSort(q);
  if (!raw || !(raw in WORK_SORTS)) return fallback;
  if (raw === "relevance" && fallback !== "relevance") return "popular";
  return raw as WorkSort;
}

export const REVIEW_SORTS = {
  newest: "新着順",
  popular: "人気順",
  high: "高評価順",
  low: "低評価順",
} as const;
export type ReviewSort = keyof typeof REVIEW_SORTS;

export const RANKING_KINDS = {
  overall: "総合",
  high_rated: "高評価",
  popular: "人気",
  trending: "急上昇",
  new: "新作",
  most_reviewed: "レビュー数",
} as const;
export type RankingKind = keyof typeof RANKING_KINDS;

export const RANKING_PERIODS = {
  all: "全期間",
  year: "今年",
  month: "今月",
  week: "直近7日",
} as const;
export type RankingPeriod = keyof typeof RANKING_PERIODS;

export const STATS_PERIODS = {
  "30d": "30日",
  "90d": "90日",
  year: "今年",
  "365d": "過去1年",
  all: "全期間",
} as const;
export type StatsPeriod = keyof typeof STATS_PERIODS;

export const REPORT_REASONS: Record<string, string> = {
  spam: "スパム・宣伝",
  harassment: "誹謗中傷・嫌がらせ",
  spoiler: "ネタバレ表示のないネタバレ",
  inappropriate: "不適切な内容",
  copyright: "著作権侵害",
  other: "その他",
};

export const PAGE_SIZE = 24;
export const REVIEW_IMAGE_LIMIT = 4;
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
