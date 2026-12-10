/**
 * 作品の編集履歴（work_revisions.snapshot）の差分計算。
 * DB の work_snapshot() が返す JSON と同じ形を想定する。
 */
import { WORK_STATUS_LABELS, creatorRoleLabel, detailFieldsFor, type WorkStatus } from "@/lib/constants";

export type WorkSnapshot = {
  category?: string;
  title?: string;
  original_title?: string | null;
  aliases?: string[];
  description?: string | null;
  cover_image_url?: string | null;
  release_date?: string | null;
  status?: string;
  metadata?: Record<string, unknown>;
  creators?: Array<{ name: string; role: string }>;
  genres?: string[];
  tags?: string[];
};

export type WorkChange = {
  field: string;
  label: string;
  before: string;
  after: string;
};

function str(value: unknown): string {
  if (value == null || value === "") return "";
  if (Array.isArray(value)) return value.map(str).filter(Boolean).join("、");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function creators(list: WorkSnapshot["creators"]): string {
  return (list ?? []).map((c) => `${c.name}（${creatorRoleLabel(c.role)}）`).join("、");
}

function statusLabel(status: string | undefined): string {
  if (!status) return "";
  return WORK_STATUS_LABELS[status as WorkStatus] ?? status;
}

type Labels = { categories?: Record<string, string> };

const BASE_FIELDS: Array<{ field: keyof WorkSnapshot; label: string; format?: (s: WorkSnapshot, labels: Labels) => string }> = [
  { field: "category", label: "カテゴリ", format: (s, l) => (s.category ? (l.categories?.[s.category] ?? s.category) : "") },
  { field: "title", label: "タイトル" },
  { field: "original_title", label: "原題" },
  { field: "aliases", label: "別名" },
  { field: "description", label: "あらすじ・説明" },
  { field: "cover_image_url", label: "カバー画像" },
  { field: "release_date", label: "発売日・公開日" },
  { field: "status", label: "状態", format: (s) => statusLabel(s.status) },
  { field: "creators", label: "制作者", format: (s) => creators(s.creators) },
  { field: "genres", label: "ジャンル" },
  { field: "tags", label: "タグ" },
];

/** 直前の版との差分。before が null（初版）の場合は値のある項目をすべて返す */
export function diffWorkSnapshots(before: WorkSnapshot | null, after: WorkSnapshot, labels: { categories?: Record<string, string> } = {}): WorkChange[] {
  const changes: WorkChange[] = [];
  for (const { field, label, format } of BASE_FIELDS) {
    const b = before ? (format ? format(before, labels) : str(before[field])) : "";
    const a = format ? format(after, labels) : str(after[field]);
    if (b !== a) changes.push({ field, label, before: b, after: a });
  }

  // カテゴリ固有の詳細項目（ラベルはカテゴリ定義から、未定義のキーはキー名で表示）
  const category = after.category ?? before?.category ?? "";
  const detailLabels = new Map(detailFieldsFor(category).map((f) => [f.key, f.label]));
  const bMeta = before?.metadata ?? {};
  const aMeta = after.metadata ?? {};
  const keys = [...new Set([...Object.keys(bMeta), ...Object.keys(aMeta)])].sort();
  for (const key of keys) {
    const b = str(bMeta[key]);
    const a = str(aMeta[key]);
    if (b !== a) changes.push({ field: `metadata.${key}`, label: detailLabels.get(key) ?? key, before: b, after: a });
  }
  return changes;
}
