"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/data/auth";
import { isUuid } from "@/lib/data/works";
import { type ActionResult, dbErrorMessage } from "./types";

export async function toggleFollow(targetUserId: string, follow: boolean): Promise<ActionResult<{ following: boolean }>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "フォローするにはログインしてください" };
  if (!isUuid(targetUserId)) return { ok: false, error: "ユーザーが見つかりません" };
  if (targetUserId === user.id) return { ok: false, error: "自分自身はフォローできません" };

  const supabase = await createClient();
  const { error } = follow
    ? await supabase
        .from("follows")
        .upsert({ follower_id: user.id, following_id: targetUserId }, { onConflict: "follower_id,following_id", ignoreDuplicates: true })
    : await supabase.from("follows").delete().eq("follower_id", user.id).eq("following_id", targetUserId);
  if (error) return { ok: false, error: dbErrorMessage(error, "フォローの更新に失敗しました") };

  revalidatePath("/", "layout");
  return { ok: true, data: { following: follow } };
}
