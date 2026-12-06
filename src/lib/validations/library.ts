import { z } from "zod";
import { LIBRARY_STATUSES, type LibraryStatus } from "@/lib/constants";
import { isValidDate } from "./work";

export const libraryStatusSchema = z.enum(LIBRARY_STATUSES as [LibraryStatus, ...LibraryStatus[]]);

const optionalInt = (max: number, min = 0) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) >= min && Number(v) <= max), `${min}〜${max} の整数で入力してください`);

export const libraryFormSchema = z
  .object({
    status: libraryStatusSchema,
    started_at: z.string().refine((v) => v === "" || isValidDate(v), "日付が不正です"),
    completed_at: z.string().refine((v) => v === "" || isValidDate(v), "日付が不正です"),
    consumption_count: optionalInt(999),
    progress_percent: optionalInt(100),
    progress_current: optionalInt(1_000_000),
    progress_total: optionalInt(1_000_000, 1),
    clear_status: z.enum(["", "not_cleared", "cleared", "all_clear"]),
    personal_note: z.string().trim().max(2000, "2000文字以内で入力してください"),
    is_favorite: z.boolean(),
  })
  .refine((v) => !v.started_at || !v.completed_at || v.completed_at >= v.started_at, {
    path: ["completed_at"],
    message: "完了日は開始日以降にしてください",
  })
  .refine((v) => !v.progress_current || !v.progress_total || Number(v.progress_current) <= Number(v.progress_total), {
    path: ["progress_current"],
    message: "全体の数以下で入力してください",
  });
export type LibraryFormValues = z.infer<typeof libraryFormSchema>;

const num = (v: string) => (v === "" ? null : Number(v));

export function toLibraryRow(values: LibraryFormValues) {
  return {
    status: values.status,
    started_at: values.started_at || null,
    completed_at: values.completed_at || null,
    consumption_count: num(values.consumption_count) ?? 0,
    progress_percent: num(values.progress_percent),
    progress_current: num(values.progress_current),
    progress_total: num(values.progress_total),
    progress_detail: values.clear_status ? { clear_status: values.clear_status } : {},
    personal_note: values.personal_note || null,
  };
}
