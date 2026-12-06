import { z } from "zod";
import { LIBRARY_STATUSES, type LibraryStatus } from "@/lib/constants";
import { isValidDate } from "./work";

export const libraryStatusSchema = z.enum(LIBRARY_STATUSES as [LibraryStatus, ...LibraryStatus[]]);

export const libraryFormSchema = z
  .object({
    status: libraryStatusSchema,
    progress: z
      .string()
      .trim()
      .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) <= 100000), "0以上の整数で入力してください"),
    is_favorite: z.boolean(),
    started_on: z.string().refine((v) => v === "" || isValidDate(v), "日付が不正です"),
    finished_on: z.string().refine((v) => v === "" || isValidDate(v), "日付が不正です"),
    note: z.string().trim().max(1000, "1000文字以内で入力してください"),
  })
  .refine((v) => !v.started_on || !v.finished_on || v.finished_on >= v.started_on, {
    path: ["finished_on"],
    message: "終了日は開始日以降にしてください",
  });
export type LibraryFormValues = z.infer<typeof libraryFormSchema>;

export function toLibraryRow(values: LibraryFormValues) {
  return {
    status: values.status,
    progress: values.progress === "" ? null : Number(values.progress),
    is_favorite: values.is_favorite,
    started_on: values.started_on || null,
    finished_on: values.finished_on || null,
    note: values.note || null,
  };
}
