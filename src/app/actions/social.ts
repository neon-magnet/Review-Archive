"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/data/auth";
import { type ActionResult, dbErrorMessage, isUuid } from "./types";

async function check(targetUserId: string, verb: string) {
  const user = await getCurrentUser();
  if (!user) return { error: `${verb}するにはログインしてください` } as const;
  if (user.isSuspended) return { error: "アカウントが利用停止中のため操作できません" } as const;
  if (!isUuid(targetUserId)) return { error: "ユーザーが見つかりません" } as const;
  if (targetUserId === user.id) return { error: `自分自身は${verb}できません` } as const;
  return { user } as const;
}

export async function toggleFollow(targetUserId: string, follow: boolean): Promise<ActionResult<{ following: boolean }>> {
  const auth = await check(targetUserId, "フォロー");
  if ("error" in auth) return { ok: false, error: auth.error! };

  const supabase = await createClient();
  const { error } = follow
    ? await supabase
        .from("follows")
        .upsert({ follower_id: auth.user.id, following_id: targetUserId }, { onConflict: "follower_id,following_id", ignoreDuplicates: true })
    : await supabase.from("follows").delete().eq("follower_id", auth.user.id).eq("following_id", targetUserId);
  if (error) return { ok: false, error: error.code === "42501" ? "このユーザーはフォローできません" : dbErrorMessage(error, "フォローの更新に失敗しました") };

  revalidatePath("/", "layout");
  return { ok: true, data: { following: follow } };
}

/** ブロック: 相手は自分のコンテンツを閲覧・フォロー・いいね・コメントできなくなる */
export async function toggleBlock(targetUserId: string, block: boolean): Promise<ActionResult> {
  const auth = await check(targetUserId, "ブロック");
  if ("error" in auth) return { ok: false, error: auth.error! };
  const supabase = await createClient();
  const { error } = block
    ? await supabase
        .from("user_blocks")
        .upsert({ blocker_id: auth.user.id, blocked_id: targetUserId }, { onConflict: "blocker_id,blocked_id", ignoreDuplicates: true })
    : await supabase.from("user_blocks").delete().eq("blocker_id", auth.user.id).eq("blocked_id", targetUserId);
  if (error) return { ok: false, error: dbErrorMessage(error, "ブロックの更新に失敗しました") };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** ミュート: 自分のフィード・一覧・通知から相手を非表示にする（相手には通知されない） */
export async function toggleMute(targetUserId: string, mute: boolean): Promise<ActionResult> {
  const auth = await check(targetUserId, "ミュート");
  if ("error" in auth) return { ok: false, error: auth.error! };
  const supabase = await createClient();
  const { error } = mute
    ? await supabase
        .from("user_mutes")
        .upsert({ muter_id: auth.user.id, muted_id: targetUserId }, { onConflict: "muter_id,muted_id", ignoreDuplicates: true })
    : await supabase.from("user_mutes").delete().eq("muter_id", auth.user.id).eq("muted_id", targetUserId);
  if (error) return { ok: false, error: dbErrorMessage(error, "ミュートの更新に失敗しました") };
  revalidatePath("/", "layout");
  return { ok: true };
}
