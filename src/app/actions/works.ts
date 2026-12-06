"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/data/auth";
import { isUuid } from "@/lib/data/works";
import { toSaveWorkPayload, workFormSchema, type WorkFormValues } from "@/lib/validations/work";
import { type ActionResult, dbErrorMessage, zodFieldErrors } from "./types";

export async function saveWork(workId: string | null, values: WorkFormValues): Promise<ActionResult<{ id: string }>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ログインが必要です" };
  if (workId !== null && !isUuid(workId)) return { ok: false, error: "作品が見つかりません" };

  const parsed = workFormSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };

  const payload = toSaveWorkPayload(parsed.data);
  const supabase = await createClient();
  const { data: mediaType } = await supabase.from("media_types").select("code").eq("code", payload.work.media_type).maybeSingle();
  if (!mediaType) return { ok: false, error: "ジャンルが不正です", fieldErrors: { media_type: "ジャンルが不正です" } };

  const { data, error } = await supabase.rpc("save_work", {
    // 新規作成時は null を渡す（生成型では非 null だが関数は null を受け付ける）
    p_work_id: workId as string,
    p_work: payload.work,
    p_creators: payload.creators,
    p_tags: payload.tags,
  });
  if (error || !data) return { ok: false, error: dbErrorMessage(error, "作品の保存に失敗しました") };

  revalidatePath("/", "layout");
  return { ok: true, data: { id: data } };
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
  redirect("/works");
}
