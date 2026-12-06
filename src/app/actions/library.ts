"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/data/auth";
import { isUuid } from "@/lib/data/works";
import type { LibraryStatus } from "@/lib/constants";
import { libraryFormSchema, libraryStatusSchema, toLibraryRow, type LibraryFormValues } from "@/lib/validations/library";
import { type ActionResult, dbErrorMessage, zodFieldErrors } from "./types";

export async function saveLibraryEntry(workId: string, values: LibraryFormValues): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ログインが必要です" };
  if (!isUuid(workId)) return { ok: false, error: "作品が見つかりません" };

  const parsed = libraryFormSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };

  const supabase = await createClient();
  const { error } = await supabase
    .from("library_entries")
    .upsert({ user_id: user.id, work_id: workId, ...toLibraryRow(parsed.data) }, { onConflict: "user_id,work_id" });
  if (error) return { ok: false, error: dbErrorMessage(error, "ライブラリの更新に失敗しました") };

  revalidatePath("/", "layout");
  return { ok: true };
}

/** ステータスだけを素早く変更（未登録なら登録） */
export async function setLibraryStatus(workId: string, status: LibraryStatus): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ライブラリに追加するにはログインしてください" };
  if (!isUuid(workId)) return { ok: false, error: "作品が見つかりません" };
  const parsed = libraryStatusSchema.safeParse(status);
  if (!parsed.success) return { ok: false, error: "ステータスが不正です" };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("library_entries")
    .select("started_on, finished_on")
    .eq("user_id", user.id)
    .eq("work_id", workId)
    .maybeSingle();

  const today = new Date().toISOString().slice(0, 10);
  const patch: { status: LibraryStatus; started_on?: string; finished_on?: string } = { status: parsed.data };
  if (parsed.data === "in_progress" && !existing?.started_on) patch.started_on = today;
  if (parsed.data === "completed" && !existing?.finished_on) patch.finished_on = today;

  const { error } = existing
    ? await supabase.from("library_entries").update(patch).eq("user_id", user.id).eq("work_id", workId)
    : await supabase.from("library_entries").insert({ user_id: user.id, work_id: workId, ...patch });
  if (error) return { ok: false, error: dbErrorMessage(error, "ライブラリの更新に失敗しました") };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function toggleFavorite(workId: string, favorite: boolean): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ログインが必要です" };
  if (!isUuid(workId)) return { ok: false, error: "作品が見つかりません" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("library_entries")
    .update({ is_favorite: favorite })
    .eq("user_id", user.id)
    .eq("work_id", workId)
    .select("work_id");
  if (error) return { ok: false, error: dbErrorMessage(error) };
  if (!data?.length) {
    const { error: insertError } = await supabase
      .from("library_entries")
      .insert({ user_id: user.id, work_id: workId, status: "planned", is_favorite: favorite });
    if (insertError) return { ok: false, error: dbErrorMessage(insertError) };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function removeFromLibrary(workId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ログインが必要です" };
  if (!isUuid(workId)) return { ok: false, error: "作品が見つかりません" };

  const supabase = await createClient();
  const { error } = await supabase.from("library_entries").delete().eq("user_id", user.id).eq("work_id", workId);
  if (error) return { ok: false, error: dbErrorMessage(error, "削除に失敗しました") };

  revalidatePath("/", "layout");
  return { ok: true };
}
