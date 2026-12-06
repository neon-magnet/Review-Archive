"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/data/auth";
import { isUuid } from "@/lib/data/works";
import { commentFormSchema, reviewFormSchema, type CommentFormValues, type ReviewFormValues } from "@/lib/validations/review";
import { type ActionResult, dbErrorMessage, zodFieldErrors } from "./types";

/** 作品へのレビューを作成・更新（1ユーザー1作品1レビュー） */
export async function saveReview(workId: string, values: ReviewFormValues): Promise<ActionResult<{ id: string }>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ログインが必要です" };
  if (!isUuid(workId)) return { ok: false, error: "作品が見つかりません" };

  const parsed = reviewFormSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reviews")
    .upsert(
      {
        work_id: workId,
        user_id: user.id,
        rating: parsed.data.rating,
        title: parsed.data.title || null,
        body: parsed.data.body,
        has_spoilers: parsed.data.has_spoilers,
      },
      { onConflict: "work_id,user_id" },
    )
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: dbErrorMessage(error, "レビューの保存に失敗しました") };

  revalidatePath("/", "layout");
  return { ok: true, data: { id: data.id } };
}

export async function deleteReview(reviewId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ログインが必要です" };
  if (!isUuid(reviewId)) return { ok: false, error: "レビューが見つかりません" };

  const supabase = await createClient();
  const { data, error } = await supabase.from("reviews").delete().eq("id", reviewId).select("id");
  if (error) return { ok: false, error: dbErrorMessage(error, "削除に失敗しました") };
  if (!data?.length) return { ok: false, error: "このレビューを削除する権限がありません" };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function toggleLike(reviewId: string, like: boolean): Promise<ActionResult<{ liked: boolean }>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "いいねするにはログインしてください" };
  if (!isUuid(reviewId)) return { ok: false, error: "レビューが見つかりません" };

  const supabase = await createClient();
  if (like) {
    const { data: review } = await supabase.from("reviews").select("user_id").eq("id", reviewId).maybeSingle();
    if (!review) return { ok: false, error: "レビューが見つかりません" };
    if (review.user_id === user.id) return { ok: false, error: "自分のレビューにはいいねできません" };
    const { error } = await supabase
      .from("review_likes")
      .upsert({ review_id: reviewId, user_id: user.id }, { onConflict: "review_id,user_id", ignoreDuplicates: true });
    if (error) return { ok: false, error: dbErrorMessage(error) };
  } else {
    const { error } = await supabase.from("review_likes").delete().eq("review_id", reviewId).eq("user_id", user.id);
    if (error) return { ok: false, error: dbErrorMessage(error) };
  }
  revalidatePath("/", "layout");
  return { ok: true, data: { liked: like } };
}

export async function addComment(reviewId: string, values: CommentFormValues): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "コメントするにはログインしてください" };
  if (!isUuid(reviewId)) return { ok: false, error: "レビューが見つかりません" };

  const parsed = commentFormSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };

  const supabase = await createClient();
  const { error } = await supabase.from("review_comments").insert({ review_id: reviewId, user_id: user.id, body: parsed.data.body });
  if (error) return { ok: false, error: dbErrorMessage(error, "コメントの投稿に失敗しました") };

  revalidatePath(`/reviews/${reviewId}`);
  return { ok: true };
}

export async function deleteComment(commentId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ログインが必要です" };
  if (!isUuid(commentId)) return { ok: false, error: "コメントが見つかりません" };

  const supabase = await createClient();
  const { data, error } = await supabase.from("review_comments").delete().eq("id", commentId).select("review_id");
  if (error) return { ok: false, error: dbErrorMessage(error, "削除に失敗しました") };
  if (!data?.length) return { ok: false, error: "このコメントを削除する権限がありません" };

  revalidatePath(`/reviews/${data[0].review_id}`);
  return { ok: true };
}
