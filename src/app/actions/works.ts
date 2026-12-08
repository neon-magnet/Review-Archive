"use server";

import type { Json } from "@/types/database";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/data/auth";
import { fetchExternalWork } from "@/lib/external";
import { externalImportSchema, toSaveWorkPayload, workFormSchema, type ExternalImportValues, type WorkFormValues } from "@/lib/validations/work";
import { type ActionResult, dbErrorMessage, isUuid, zodFieldErrors } from "./types";

export async function saveWork(workId: string | null, values: WorkFormValues): Promise<ActionResult<{ id: string }>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ログインが必要です" };
  if (user.isSuspended) return { ok: false, error: "アカウントが利用停止中のため操作できません" };
  if (workId !== null && !isUuid(workId)) return { ok: false, error: "作品が見つかりません" };

  const parsed = workFormSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };

  const payload = toSaveWorkPayload(parsed.data);
  const supabase = await createClient();
  const { data: category } = await supabase.from("categories").select("code").eq("code", payload.work.category).maybeSingle();
  if (!category) return { ok: false, error: "カテゴリが不正です", fieldErrors: { category: "カテゴリが不正です" } };

  const { data, error } = await supabase.rpc("save_work", {
    // 新規作成時は null を渡す（生成型では非 null だが関数は null を受け付ける）
    p_work_id: workId as string,
    p_work: payload.work,
    p_creators: payload.creators,
    p_genre_ids: payload.genre_ids,
    p_tags: payload.tags,
  });
  if (error || !data) return { ok: false, error: dbErrorMessage(error, "作品の保存に失敗しました") };

  revalidatePath("/", "layout");
  return { ok: true, data: { id: data } };
}

/**
 * 外部 API の作品を取り込む。クライアントから送られた内容は信用せず、
 * サーバー側で外部 API から取得し直してから保存する。既に取り込み済みなら既存の作品を返す。
 */
export async function importExternalWork(values: ExternalImportValues): Promise<ActionResult<{ id: string; existed: boolean }>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ログインが必要です" };
  if (user.isSuspended) return { ok: false, error: "アカウントが利用停止中のため操作できません" };
  const parsed = externalImportSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "取り込み対象が不正です" };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("works")
    .select("id")
    .eq("external_source", parsed.data.source)
    .eq("external_id", parsed.data.id)
    .maybeSingle();
  if (existing) return { ok: true, data: { id: existing.id, existed: true } };

  const result = await fetchExternalWork(parsed.data.source, parsed.data.id, parsed.data.category);
  if (!result.ok) return { ok: false, error: result.error };
  const w = result.work;

  const { data, error } = await supabase.rpc("save_work", {
    p_work_id: null as unknown as string,
    p_work: {
      category: w.category,
      title: w.title,
      original_title: w.original_title ?? "",
      aliases: w.aliases ?? [],
      description: w.description ?? "",
      cover_image_url: w.cover_image_url ?? "",
      release_date: w.release_date ?? "",
      status: w.status ?? "unknown",
      metadata: w.metadata ?? {},
    },
    p_creators: w.creators ?? [],
    p_genre_ids: [],
    p_tags: (w.tags ?? []).slice(0, 10),
    p_external: { source: w.source, id: w.external_id, url: w.external_url ?? "", data: (w.raw ?? {}) as Json },
  });
  if (error || !data) return { ok: false, error: dbErrorMessage(error, "作品の取り込みに失敗しました") };

  revalidatePath("/", "layout");
  return { ok: true, data: { id: data, existed: false } };
}

export async function deleteWork(workId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ログインが必要です" };
  if (!isUuid(workId)) return { ok: false, error: "作品が見つかりません" };

  const supabase = await createClient();
  const { data, error } = await supabase.from("works").delete().eq("id", workId).select("id");
  if (error) return { ok: false, error: dbErrorMessage(error, "削除に失敗しました") };
  if (!data?.length) return { ok: false, error: "この作品を削除する権限がありません" };

  revalidatePath("/", "layout");
  redirect("/explore");
}

/** 作品を過去の版に戻す（登録者・管理者のみ。権限は DB 側でも検証） */
export async function restoreWorkRevision(workId: string, revisionId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ログインが必要です" };
  if (user.isSuspended) return { ok: false, error: "アカウントが利用停止中のため操作できません" };
  if (!isUuid(workId) || !isUuid(revisionId)) return { ok: false, error: "編集履歴が見つかりません" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("restore_work_revision", { p_revision_id: revisionId });
  if (error) return { ok: false, error: error.hint || dbErrorMessage(error, "元に戻せませんでした") };
  revalidatePath(`/works/${workId}`, "layout");
  revalidatePath("/explore");
  return { ok: true };
}
