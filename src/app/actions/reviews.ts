"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/data/auth";
import {
  commentFormSchema,
  reportFormSchema,
  reviewFormSchema,
  toSaveReviewPayload,
  type CommentFormValues,
  type ReportFormValues,
  type ReviewFormValues,
} from "@/lib/validations/review";
import { type ActionResult, dbErrorMessage, isUuid, zodFieldErrors } from "./types";

async function requireActiveUser() {
  const user = await getCurrentUser();
  if (!user) return { error: "ログインが必要です" } as const;
  if (user.isSuspended) return { error: "アカウントが利用停止中のため操作できません" } as const;
  return { user } as const;
}

/** レビューの作成・更新（1 ユーザー 1 作品 1 レビュー。本文・項目別評価・タグを一括保存） */
export async function saveReview(workId: string, values: ReviewFormValues): Promise<ActionResult<{ id: string }>> {
  const auth = await requireActiveUser();
  if ("error" in auth) return { ok: false, error: auth.error! };
  if (!isUuid(workId)) return { ok: false, error: "作品が見つかりません" };

  const parsed = reviewFormSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };

  const supabase = await createClient();
  const { data: work } = await supabase.from("works").select("id").eq("id", workId).maybeSingle();
  if (!work) return { ok: false, error: "作品が見つかりません" };

  const { data, error } = await supabase.rpc("save_review", { p_work_id: workId, ...toSaveReviewPayload(parsed.data) });
  if (error || !data) return { ok: false, error: dbErrorMessage(error, "レビューの保存に失敗しました") };

  revalidatePath("/", "layout");
  return { ok: true, data: { id: data } };
}

/** 自分のレビューのみ削除できる（他人のレビューは RLS で拒否され、0 件削除となる） */
export async function deleteReview(reviewId: string): Promise<ActionResult> {
  const auth = await requireActiveUser();
  if ("error" in auth) return { ok: false, error: auth.error! };
  if (!isUuid(reviewId)) return { ok: false, error: "レビューが見つかりません" };

  const supabase = await createClient();
  const { data: images } = await supabase.from("review_images").select("storage_path").eq("review_id", reviewId);
  const { data, error } = await supabase
    .from("reviews")
    .delete()
    .eq("id", reviewId)
    .eq("user_id", auth.user.id)
    .select("id");
  if (error) return { ok: false, error: dbErrorMessage(error, "削除に失敗しました") };
  if (!data?.length) return { ok: false, error: "このレビューを削除する権限がありません" };
  if (images && images.length > 0) {
    await supabase.storage.from("review-images").remove(images.map((i) => i.storage_path));
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

/** アップロード済みの画像をレビューに紐づける（パス・所有者・枚数は DB トリガーでも検証） */
export async function attachReviewImages(reviewId: string, paths: string[]): Promise<ActionResult> {
  const auth = await requireActiveUser();
  if ("error" in auth) return { ok: false, error: auth.error! };
  if (!isUuid(reviewId)) return { ok: false, error: "レビューが見つかりません" };
  const pathRe = new RegExp(`^${auth.user.id}/[0-9a-f-]{36}\\.(jpg|jpeg|png|webp|gif)$`);
  if (paths.length === 0) return { ok: true };
  if (paths.length > 4 || paths.some((p) => !pathRe.test(p))) return { ok: false, error: "画像のパスが不正です" };

  const supabase = await createClient();
  const { count } = await supabase.from("review_images").select("id", { count: "exact", head: true }).eq("review_id", reviewId);
  const rows = paths.map((storage_path, i) => ({
    review_id: reviewId,
    user_id: auth.user.id,
    storage_path,
    sort_order: (count ?? 0) + i,
  }));
  const { error } = await supabase.from("review_images").insert(rows);
  if (error) {
    await supabase.storage.from("review-images").remove(paths);
    return { ok: false, error: dbErrorMessage(error, "画像の保存に失敗しました") };
  }
  revalidatePath(`/reviews/${reviewId}`);
  return { ok: true };
}

export async function removeReviewImage(imageId: string): Promise<ActionResult> {
  const auth = await requireActiveUser();
  if ("error" in auth) return { ok: false, error: auth.error! };
  if (!isUuid(imageId)) return { ok: false, error: "画像が見つかりません" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("review_images")
    .delete()
    .eq("id", imageId)
    .eq("user_id", auth.user.id)
    .select("storage_path, review_id");
  if (error || !data?.length) return { ok: false, error: dbErrorMessage(error, "画像を削除できませんでした") };
  await supabase.storage.from("review-images").remove([data[0].storage_path]);
  revalidatePath(`/reviews/${data[0].review_id}`);
  return { ok: true };
}

export async function toggleLike(reviewId: string, like: boolean): Promise<ActionResult<{ liked: boolean }>> {
  const auth = await requireActiveUser();
  if ("error" in auth) return { ok: false, error: auth.error === "ログインが必要です" ? "いいねするにはログインしてください" : auth.error! };
  if (!isUuid(reviewId)) return { ok: false, error: "レビューが見つかりません" };

  const supabase = await createClient();
  if (like) {
    const { error } = await supabase.from("review_likes").insert({ review_id: reviewId, user_id: auth.user.id });
    // 既にいいね済み（重複）は成功として扱う
    if (error && error.code !== "23505") return { ok: false, error: dbErrorMessage(error, "いいねできませんでした") };
  } else {
    const { error } = await supabase.from("review_likes").delete().eq("review_id", reviewId).eq("user_id", auth.user.id);
    if (error) return { ok: false, error: dbErrorMessage(error, "いいねを取り消せませんでした") };
  }
  revalidatePath(`/reviews/${reviewId}`);
  return { ok: true, data: { liked: like } };
}

export async function addComment(
  reviewId: string,
  values: CommentFormValues,
  parentId?: string | null,
): Promise<ActionResult<{ id: string }>> {
  const auth = await requireActiveUser();
  if ("error" in auth) return { ok: false, error: auth.error === "ログインが必要です" ? "コメントするにはログインしてください" : auth.error! };
  if (!isUuid(reviewId) || (parentId != null && !isUuid(parentId))) return { ok: false, error: "レビューが見つかりません" };
  const parsed = commentFormSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("comments")
    .insert({ review_id: reviewId, user_id: auth.user.id, body: parsed.data.body, parent_id: parentId ?? null })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: dbErrorMessage(error, "コメントの投稿に失敗しました") };
  revalidatePath(`/reviews/${reviewId}`);
  return { ok: true, data: { id: data.id } };
}

export async function updateComment(commentId: string, values: CommentFormValues): Promise<ActionResult> {
  const auth = await requireActiveUser();
  if ("error" in auth) return { ok: false, error: auth.error! };
  if (!isUuid(commentId)) return { ok: false, error: "コメントが見つかりません" };
  const parsed = commentFormSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("comments")
    .update({ body: parsed.data.body })
    .eq("id", commentId)
    .eq("user_id", auth.user.id)
    .select("review_id");
  if (error) return { ok: false, error: dbErrorMessage(error, "コメントの更新に失敗しました") };
  if (!data?.length) return { ok: false, error: "このコメントを編集する権限がありません" };
  revalidatePath(`/reviews/${data[0].review_id}`);
  return { ok: true };
}

export async function deleteComment(commentId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ログインが必要です" };
  if (!isUuid(commentId)) return { ok: false, error: "コメントが見つかりません" };

  const supabase = await createClient();
  const { data, error } = await supabase.from("comments").delete().eq("id", commentId).select("review_id");
  if (error) return { ok: false, error: dbErrorMessage(error, "削除に失敗しました") };
  if (!data?.length) return { ok: false, error: "このコメントを削除する権限がありません" };
  revalidatePath(`/reviews/${data[0].review_id}`);
  return { ok: true };
}

export async function submitReport(values: ReportFormValues): Promise<ActionResult> {
  const auth = await requireActiveUser();
  if ("error" in auth) return { ok: false, error: auth.error! };
  const parsed = reportFormSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };

  const supabase = await createClient();
  const { error } = await supabase.from("reports").insert({
    reporter_id: auth.user.id,
    target_type: parsed.data.target_type,
    target_id: parsed.data.target_id,
    reason: parsed.data.reason,
    details: parsed.data.details || null,
  });
  if (error?.code === "23505") return { ok: false, error: "この内容は既に通報済みです。対応をお待ちください" };
  if (error) return { ok: false, error: dbErrorMessage(error, "通報に失敗しました") };
  return { ok: true };
}
