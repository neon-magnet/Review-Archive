"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/data/auth";
import { type ActionResult, dbErrorMessage, isUuid, zodFieldErrors } from "./types";

/** 画面側の確認に加え、すべての操作は DB 側（RLS / is_admin()）でも権限を検証する */
async function requireAdminAction() {
  const user = await getCurrentUser();
  if (!user?.isAdmin) return null;
  return user;
}

const DENIED = { ok: false as const, error: "管理者のみ実行できます" };

export async function setUserSuspension(userId: string, suspend: boolean, reason?: string): Promise<ActionResult> {
  const admin = await requireAdminAction();
  if (!admin) return DENIED;
  if (!isUuid(userId)) return { ok: false, error: "ユーザーが見つかりません" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_suspension", {
    p_user: userId,
    p_suspend: suspend,
    p_reason: reason?.slice(0, 500) || undefined,
  });
  if (error) return { ok: false, error: dbErrorMessage(error, "更新に失敗しました") };
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function adminDeleteReview(reviewId: string): Promise<ActionResult> {
  const admin = await requireAdminAction();
  if (!admin) return DENIED;
  if (!isUuid(reviewId)) return { ok: false, error: "レビューが見つかりません" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("reviews").delete().eq("id", reviewId).select("id");
  if (error || !data?.length) return { ok: false, error: dbErrorMessage(error, "削除できませんでした") };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function adminDeleteComment(commentId: string): Promise<ActionResult> {
  const admin = await requireAdminAction();
  if (!admin) return DENIED;
  if (!isUuid(commentId)) return { ok: false, error: "コメントが見つかりません" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("comments").delete().eq("id", commentId).select("id");
  if (error || !data?.length) return { ok: false, error: dbErrorMessage(error, "削除できませんでした") };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function adminDeleteTag(tagId: string): Promise<ActionResult> {
  const admin = await requireAdminAction();
  if (!admin) return DENIED;
  if (!isUuid(tagId)) return { ok: false, error: "タグが見つかりません" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("tags").delete().eq("id", tagId).select("id");
  if (error || !data?.length) return { ok: false, error: dbErrorMessage(error, "削除できませんでした") };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function resolveReport(reportId: string, status: "resolved" | "dismissed", note?: string): Promise<ActionResult> {
  const admin = await requireAdminAction();
  if (!admin) return DENIED;
  if (!isUuid(reportId)) return { ok: false, error: "通報が見つかりません" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reports")
    .update({ status, resolved_by: admin.id, resolved_at: new Date().toISOString(), resolution_note: note?.slice(0, 1000) || null })
    .eq("id", reportId)
    .select("id");
  if (error || !data?.length) return { ok: false, error: dbErrorMessage(error, "更新できませんでした") };
  revalidatePath("/admin", "layout");
  return { ok: true };
}

const rankingSettingsSchema = z.object({
  min_reviews: z.coerce.number().int().min(1).max(1000),
  high_rated_min_reviews: z.coerce.number().int().min(1).max(1000),
  bayes_weight: z.coerce.number().int().min(0).max(1000),
  trending_days: z.coerce.number().int().min(1).max(90),
  new_release_days: z.coerce.number().int().min(1).max(3650),
});
export type RankingSettingsValues = z.input<typeof rankingSettingsSchema>;

export async function updateRankingSettings(values: RankingSettingsValues): Promise<ActionResult> {
  const admin = await requireAdminAction();
  if (!admin) return DENIED;
  const parsed = rankingSettingsSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ranking_settings")
    .update({ ...parsed.data, updated_by: admin.id })
    .eq("id", 1)
    .select("id");
  if (error || !data?.length) return { ok: false, error: dbErrorMessage(error, "更新できませんでした") };
  revalidatePath("/", "layout");
  return { ok: true };
}

const announcementSchema = z.object({
  title: z.string().trim().min(1, "タイトルを入力してください").max(100),
  body: z.string().trim().min(1, "本文を入力してください").max(1000),
  link: z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === "" || /^\/[A-Za-z0-9/_\-?=&.%]*$/.test(v), "サイト内のパス（/ から始まる）を入力してください"),
});

export async function broadcastAnnouncement(values: z.input<typeof announcementSchema>): Promise<ActionResult<{ count: number }>> {
  const admin = await requireAdminAction();
  if (!admin) return DENIED;
  const parsed = announcementSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("broadcast_announcement", {
    p_title: parsed.data.title,
    p_body: parsed.data.body,
    p_link: parsed.data.link || undefined,
  });
  if (error) return { ok: false, error: dbErrorMessage(error, "送信に失敗しました") };
  revalidatePath("/", "layout");
  return { ok: true, data: { count: data ?? 0 } };
}

/** 重複作品の統合。source のレビュー・ライブラリ等を target に移して source を削除する */
export async function mergeWorks(sourceId: string, targetId: string): Promise<ActionResult<{ reviews: number; library: number; conflicts: number }>> {
  const admin = await requireAdminAction();
  if (!admin) return DENIED;
  if (!isUuid(sourceId) || !isUuid(targetId)) return { ok: false, error: "作品が見つかりません" };
  if (sourceId === targetId) return { ok: false, error: "統合元と統合先には異なる作品を指定してください" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_merge_works", { p_source: sourceId, p_target: targetId });
  if (error) return { ok: false, error: dbErrorMessage(error, "統合に失敗しました") };
  revalidatePath("/", "layout");
  const result = (data ?? {}) as { reviews?: number; library?: number; conflicts?: number };
  return { ok: true, data: { reviews: result.reviews ?? 0, library: result.library ?? 0, conflicts: result.conflicts ?? 0 } };
}
