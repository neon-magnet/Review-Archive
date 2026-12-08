"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/data/auth";
import { searchWorks } from "@/lib/data/works";
import { relationFormSchema, type RelationFormValues } from "@/lib/validations/franchise";
import { type ActionResult, dbErrorMessage, isUuid, zodFieldErrors } from "./types";

export type WorkPickerItem = { id: string; title: string; category: string; release_date: string | null; is_sample: boolean };

/** 関係を登録する相手作品の検索（作品ピッカー用） */
export async function searchWorksForPicker(query: string): Promise<ActionResult<WorkPickerItem[]>> {
  const q = query.trim().slice(0, 100);
  if (q.length < 1) return { ok: true, data: [] };
  const { items } = await searchWorks({ q, sort: "popular", pageSize: 10 });
  return {
    ok: true,
    data: items.map((w) => ({ id: w.id, title: w.title, category: w.category, release_date: w.release_date, is_sample: w.is_sample })),
  };
}

/** 作品関係の登録（権限は RLS で検証: どちらかの作品の登録者、または管理者） */
export async function addWorkRelation(workId: string, values: RelationFormValues): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ログインが必要です" };
  if (user.isSuspended) return { ok: false, error: "アカウントが利用停止中のため操作できません" };
  if (!isUuid(workId)) return { ok: false, error: "作品が見つかりません" };
  const parsed = relationFormSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };
  const v = parsed.data;
  if (v.other_work_id === workId) return { ok: false, error: "同じ作品同士は関連付けできません", fieldErrors: { other_work_id: "別の作品を選択してください" } };

  const [from, to] = v.direction === "this_is" ? [workId, v.other_work_id] : [v.other_work_id, workId];
  const supabase = await createClient();
  const { error } = await supabase.from("work_relations").insert({
    from_work_id: from,
    to_work_id: to,
    type: v.type,
    coverage: v.coverage || null,
    continuation: v.continuation || null,
    created_by: user.id,
  });
  if (error) {
    if (error.code === "23505") return { ok: false, error: "この 2 作品は既に関連付けられています" };
    if (error.code === "42501") return { ok: false, error: "どちらかの作品の登録者、または管理者のみ関連付けできます" };
    if (error.code === "23514") return { ok: false, error: "入力内容が制約を満たしていません" };
    return { ok: false, error: dbErrorMessage(error, "関連付けに失敗しました") };
  }
  revalidatePath(`/works/${workId}`, "layout");
  revalidatePath(`/works/${v.other_work_id}`, "layout");
  return { ok: true };
}

/** 作品関係の削除（登録した本人・どちらかの作品の登録者・管理者。RLS で検証） */
export async function deleteWorkRelation(workId: string, relationId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ログインが必要です" };
  if (!isUuid(workId) || !isUuid(relationId)) return { ok: false, error: "関連付けが見つかりません" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("work_relations").delete().eq("id", relationId).select("from_work_id, to_work_id");
  if (error) return { ok: false, error: dbErrorMessage(error, "削除に失敗しました") };
  if (!data?.length) return { ok: false, error: "この関連付けを削除する権限がありません" };
  for (const r of data) {
    revalidatePath(`/works/${r.from_work_id}`, "layout");
    revalidatePath(`/works/${r.to_work_id}`, "layout");
  }
  return { ok: true };
}
