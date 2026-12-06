import { z } from "zod";
import { detailFieldsFor, WORK_STATUSES, type WorkStatus } from "@/lib/constants";
import { splitList } from "@/lib/utils";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const creatorInputSchema = z.object({
  name: z.string().trim().max(100, "100文字以内で入力してください"),
  role: z.string().regex(/^[a-z_]{2,30}$/, "役割が不正です"),
});

/** フォーム入力値（文字列ベース）のスキーマ */
export const workFormSchema = z
  .object({
    media_type: z.string().regex(/^[a-z][a-z0-9_]{1,30}$/, "ジャンルを選択してください"),
    title: z.string().trim().min(1, "タイトルを入力してください").max(200, "200文字以内で入力してください"),
    aliases: z.string().max(2000),
    synopsis: z.string().trim().max(5000, "5000文字以内で入力してください"),
    cover_url: z
      .string()
      .trim()
      .max(1000)
      .refine((v) => v === "" || /^https?:\/\/\S+$/.test(v), "http(s) から始まる URL を入力してください"),
    release_date: z.string().refine((v) => v === "" || isValidDate(v), "日付が不正です"),
    status: z.enum(WORK_STATUSES as [WorkStatus, ...WorkStatus[]]),
    tags: z.string().max(1000),
    creators: z.array(creatorInputSchema).max(30, "制作者は30件までです"),
    details: z.record(z.string(), z.string()),
    external_ids: z.string().max(2000),
  })
  .superRefine((values, ctx) => {
    for (const field of detailFieldsFor(values.media_type)) {
      const raw = (values.details[field.key] ?? "").trim();
      if (raw === "") continue;
      const path = ["details", field.key];
      switch (field.type) {
        case "number": {
          const n = Number(raw);
          if (!Number.isInteger(n) || n < 0 || (field.max != null && n > field.max)) {
            ctx.addIssue({ code: "custom", path, message: `0〜${field.max ?? "∞"} の整数で入力してください` });
          }
          break;
        }
        case "date":
          if (!isValidDate(raw)) ctx.addIssue({ code: "custom", path, message: "日付が不正です" });
          break;
        case "list":
          if (splitList(raw).length > 30) ctx.addIssue({ code: "custom", path, message: "30件までです" });
          break;
        default:
          if (raw.length > 200) ctx.addIssue({ code: "custom", path, message: "200文字以内で入力してください" });
      }
    }
    if (splitList(values.tags).length > 15) {
      ctx.addIssue({ code: "custom", path: ["tags"], message: "タグは15個までです" });
    }
    if (splitList(values.tags).some((t) => t.length > 30)) {
      ctx.addIssue({ code: "custom", path: ["tags"], message: "タグは1つ30文字以内です" });
    }
    if (splitList(values.aliases).length > 20) {
      ctx.addIssue({ code: "custom", path: ["aliases"], message: "別名は20個までです" });
    }
    try {
      parseExternalIds(values.external_ids);
    } catch (e) {
      ctx.addIssue({ code: "custom", path: ["external_ids"], message: (e as Error).message });
    }
  });

export type WorkFormValues = z.infer<typeof workFormSchema>;

export function isValidDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** "tmdb: 12345" 形式の行を {tmdb: "12345"} に変換 */
export function parseExternalIds(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const m = trimmed.match(/^([a-zA-Z][a-zA-Z0-9_]{0,29})\s*[:=]\s*(\S.{0,99})$/);
    if (!m) throw new Error(`「${trimmed.slice(0, 20)}」は "サービス名: ID" の形式で入力してください`);
    out[m[1].toLowerCase()] = m[2].trim();
  }
  return out;
}

export function formatExternalIds(ids: Record<string, unknown> | null | undefined): string {
  if (!ids) return "";
  return Object.entries(ids)
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join("\n");
}

/** ジャンル固有情報を型付きの JSON に変換（空欄は除外） */
export function normalizeDetails(mediaType: string, details: Record<string, string>): Record<string, string | number | string[]> {
  const out: Record<string, string | number | string[]> = {};
  for (const field of detailFieldsFor(mediaType)) {
    const raw = (details[field.key] ?? "").trim();
    if (raw === "") continue;
    switch (field.type) {
      case "number":
        out[field.key] = Number(raw);
        break;
      case "list":
        out[field.key] = splitList(raw);
        break;
      default:
        out[field.key] = raw;
    }
  }
  return out;
}

/** DB の details(JSON) をフォーム用の文字列に変換 */
export function detailsToForm(mediaType: string, details: Record<string, unknown> | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of detailFieldsFor(mediaType)) {
    const v = details?.[field.key];
    if (v == null) continue;
    out[field.key] = Array.isArray(v) ? v.join(", ") : String(v);
  }
  return out;
}

export type SaveWorkPayload = {
  work: {
    media_type: string;
    title: string;
    aliases: string[];
    synopsis: string;
    cover_url: string;
    release_date: string;
    status: WorkStatus;
    details: Record<string, string | number | string[]>;
    external_ids: Record<string, string>;
  };
  creators: Array<{ name: string; role: string }>;
  tags: string[];
};

/** 検証済みフォーム値 → save_work RPC の引数 */
export function toSaveWorkPayload(values: WorkFormValues): SaveWorkPayload {
  return {
    work: {
      media_type: values.media_type,
      title: values.title.trim(),
      aliases: splitList(values.aliases),
      synopsis: values.synopsis.trim(),
      cover_url: values.cover_url.trim(),
      release_date: values.release_date,
      status: values.status,
      details: normalizeDetails(values.media_type, values.details),
      external_ids: parseExternalIds(values.external_ids),
    },
    creators: values.creators
      .map((c) => ({ name: c.name.trim(), role: c.role }))
      .filter((c) => c.name.length > 0),
    tags: splitList(values.tags),
  };
}
