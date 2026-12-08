import { z } from "zod";
import { REVIEW_ASPECTS, SCORE_MAX, SCORE_MIN } from "@/lib/rating";
import { splitList } from "@/lib/utils";

const scoreSchema = z
  .number({ error: "点数を選択してください" })
  .int("整数で入力してください")
  .min(SCORE_MIN, `${SCORE_MIN}〜${SCORE_MAX} で入力してください`)
  .max(SCORE_MAX, `${SCORE_MIN}〜${SCORE_MAX} で入力してください`);

/** 項目別評価: 未評価は null（0 点とは区別する） */
export const aspectScoresSchema = z.object(
  Object.fromEntries(REVIEW_ASPECTS.map((a) => [a.code, scoreSchema.nullable()])) as Record<
    (typeof REVIEW_ASPECTS)[number]["code"],
    z.ZodNullable<typeof scoreSchema>
  >,
);

export const reviewFormSchema = z
  .object({
    overall_score: scoreSchema.nullable(),
    scores: aspectScoresSchema,
    title: z.string().trim().max(100, "100文字以内で入力してください"),
    body: z.string().max(20000, "20000文字以内で入力してください"),
    is_spoiler: z.boolean(),
    /** 何話・何巻時点の感想か。最後まで見た・読んだ感想なら null */
    progress_point: z
      .number({ error: "数値で入力してください" })
      .int("整数で入力してください")
      .min(1, "1 以上で入力してください")
      .max(1000000, "1000000 以下で入力してください")
      .nullable()
      .optional(),
    tags: z.string().max(400),
    status: z.enum(["draft", "published", "private"]),
  })
  .superRefine((v, ctx) => {
    if (v.status !== "draft" && v.overall_score == null) {
      ctx.addIssue({ code: "custom", path: ["overall_score"], message: "総合評価を選択してください" });
    }
    if (v.status !== "draft" && v.body.trim().length === 0 && v.title.trim().length === 0) {
      ctx.addIssue({ code: "custom", path: ["body"], message: "本文またはタイトルを入力してください" });
    }
    const tags = splitList(v.tags);
    if (tags.length > 10) ctx.addIssue({ code: "custom", path: ["tags"], message: "タグは10個までです" });
    if (tags.some((t) => t.length > 30)) ctx.addIssue({ code: "custom", path: ["tags"], message: "タグは1つ30文字以内です" });
  });
export type ReviewFormValues = z.infer<typeof reviewFormSchema>;

/** save_review RPC の引数に変換（未評価の項目は送らない） */
export function toSaveReviewPayload(values: ReviewFormValues) {
  const scores: Record<string, number> = {};
  for (const [k, v] of Object.entries(values.scores)) if (v != null) scores[k] = v;
  return {
    p_review: {
      title: values.title.trim(),
      body: values.body.trim(),
      overall_score: values.overall_score,
      is_spoiler: values.is_spoiler,
      progress_point: values.progress_point ?? null,
      status: values.status,
    },
    p_scores: scores,
    p_tags: splitList(values.tags),
  };
}

export const emptyAspectScores = () =>
  Object.fromEntries(REVIEW_ASPECTS.map((a) => [a.code, null])) as ReviewFormValues["scores"];

export const commentFormSchema = z.object({
  body: z.string().trim().min(1, "コメントを入力してください").max(1000, "1000文字以内で入力してください"),
});
export type CommentFormValues = z.infer<typeof commentFormSchema>;

export const reportFormSchema = z.object({
  target_type: z.enum(["review", "comment", "user", "work"]),
  target_id: z.uuid(),
  reason: z.enum(["spam", "harassment", "spoiler", "inappropriate", "copyright", "other"]),
  details: z.string().trim().max(1000, "1000文字以内で入力してください"),
});
export type ReportFormValues = z.infer<typeof reportFormSchema>;
