"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/data/auth";
import type { LibraryStatus } from "@/lib/constants";
import { libraryFormSchema, libraryStatusSchema, toLibraryRow, type LibraryFormValues } from "@/lib/validations/library";
import { type ActionResult, dbErrorMessage, isUuid, zodFieldErrors } from "./types";

async function activeUser() {
  const user = await getCurrentUser();
  if (!user) return { error: "ライブラリを使うにはログインしてください" } as const;
  if (user.isSuspended) return { error: "アカウントが利用停止中のため操作できません" } as const;
  return { user } as const;
}

/** 詳細の保存（未登録なら登録）。personal_note を含むため upsert ではなく insert / update を使い分ける */
export async function saveLibraryEntry(workId: string, values: LibraryFormValues): Promise<ActionResult> {
  const auth = await activeUser();
  if ("error" in auth) return { ok: false, error: auth.error! };
  if (!isUuid(workId)) return { ok: false, error: "作品が見つかりません" };

  const parsed = libraryFormSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };

  const supabase = await createClient();
  const row = toLibraryRow(parsed.data);
  const { data: updated, error } = await supabase
    .from("library_items")
    .update(row)
    .eq("user_id", auth.user.id)
    .eq("work_id", workId)
    .select("id");
  if (error) return { ok: false, error: dbErrorMessage(error, "ライブラリの更新に失敗しました") };
  if (!updated?.length) {
    const { error: insertError } = await supabase.from("library_items").insert({ user_id: auth.user.id, work_id: workId, ...row });
    if (insertError) return { ok: false, error: dbErrorMessage(insertError, "ライブラリへの追加に失敗しました") };
  }

  const fav = await setFavorite(supabase, auth.user.id, workId, parsed.data.is_favorite);
  if (fav) return { ok: false, error: fav };

  revalidatePath("/", "layout");
  return { ok: true };
}

/** ステータスだけを即時変更（未登録なら登録）。完了日などは DB トリガーで補完される */
export async function setLibraryStatus(workId: string, status: LibraryStatus): Promise<ActionResult> {
  const auth = await activeUser();
  if ("error" in auth) return { ok: false, error: auth.error! };
  if (!isUuid(workId)) return { ok: false, error: "作品が見つかりません" };
  const parsed = libraryStatusSchema.safeParse(status);
  if (!parsed.success) return { ok: false, error: "ステータスが不正です" };

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("library_items")
    .update({ status: parsed.data })
    .eq("user_id", auth.user.id)
    .eq("work_id", workId)
    .select("id");
  if (error) return { ok: false, error: dbErrorMessage(error, "ライブラリの更新に失敗しました") };
  if (!updated?.length) {
    const { error: insertError } = await supabase
      .from("library_items")
      .insert({ user_id: auth.user.id, work_id: workId, status: parsed.data });
    if (insertError) return { ok: false, error: dbErrorMessage(insertError, "ライブラリへの追加に失敗しました") };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

/** 進捗（%）のみ更新 */
export async function setLibraryProgress(workId: string, progress: number): Promise<ActionResult> {
  const auth = await activeUser();
  if ("error" in auth) return { ok: false, error: auth.error! };
  if (!isUuid(workId) || !Number.isInteger(progress) || progress < 0 || progress > 100) {
    return { ok: false, error: "進捗が不正です" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("library_items")
    .update({ progress_percent: progress, ...(progress === 100 ? { status: "completed" as const } : {}) })
    .eq("user_id", auth.user.id)
    .eq("work_id", workId)
    .select("id");
  if (error || !data?.length) return { ok: false, error: dbErrorMessage(error, "進捗を更新できませんでした") };
  revalidatePath("/", "layout");
  return { ok: true };
}

type Client = Awaited<ReturnType<typeof createClient>>;
async function setFavorite(supabase: Client, userId: string, workId: string, favorite: boolean): Promise<string | null> {
  const { error } = favorite
    ? await supabase
        .from("favorites")
        .upsert({ user_id: userId, work_id: workId }, { onConflict: "user_id,work_id", ignoreDuplicates: true })
    : await supabase.from("favorites").delete().eq("user_id", userId).eq("work_id", workId);
  return error ? dbErrorMessage(error, "お気に入りの更新に失敗しました") : null;
}

export async function toggleFavorite(workId: string, favorite: boolean): Promise<ActionResult> {
  const auth = await activeUser();
  if ("error" in auth) return { ok: false, error: auth.error! };
  if (!isUuid(workId)) return { ok: false, error: "作品が見つかりません" };
  const supabase = await createClient();
  const err = await setFavorite(supabase, auth.user.id, workId, favorite);
  if (err) return { ok: false, error: err };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function removeFromLibrary(workId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ログインが必要です" };
  if (!isUuid(workId)) return { ok: false, error: "作品が見つかりません" };

  const supabase = await createClient();
  const { error } = await supabase.from("library_items").delete().eq("user_id", user.id).eq("work_id", workId);
  if (error) return { ok: false, error: dbErrorMessage(error, "削除に失敗しました") };

  revalidatePath("/", "layout");
  return { ok: true };
}
