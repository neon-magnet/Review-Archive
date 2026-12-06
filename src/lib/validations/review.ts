import { z } from "zod";
import { RATING_MAX, RATING_MIN } from "@/lib/rating";

export const reviewFormSchema = z.object({
  rating: z
    .number({ error: "評価を選択してください" })
    .int()
    .min(RATING_MIN, "評価を選択してください")
    .max(RATING_MAX),
  title: z.string().trim().max(100, "100文字以内で入力してください"),
  body: z.string().trim().max(10000, "10000文字以内で入力してください"),
  has_spoilers: z.boolean(),
});
export type ReviewFormValues = z.infer<typeof reviewFormSchema>;

export const commentFormSchema = z.object({
  body: z.string().trim().min(1, "コメントを入力してください").max(2000, "2000文字以内で入力してください"),
});
export type CommentFormValues = z.infer<typeof commentFormSchema>;
