"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/data/auth";
import { getSupabaseEnv } from "@/lib/env";
import { profileFormSchema, type ProfileFormValues } from "@/lib/validations/profile";
import { type ActionResult, dbErrorMessage, zodFieldErrors } from "./types";

export async function updateProfile(values: ProfileFormValues): Promise<ActionResult<{ username: string }>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ログインが必要です" };

  const parsed = profileFormSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };

  // アバターは自分のストレージフォルダ内の画像のみ許可
  const avatar = parsed.data.avatar_url;
  if (avatar) {
    const { url } = getSupabaseEnv();
    const allowedPrefix = `${url}/storage/v1/object/public/avatars/${user.id}/`;
    if (!avatar.startsWith(allowedPrefix)) return { ok: false, error: "アバター画像が不正です" };
  }

  const supabase = await createClient();
  if (parsed.data.username !== user.profile.username) {
    const { data: taken } = await supabase
      .from("profiles")
      .select("id")
      .ilike("username", parsed.data.username)
      .neq("id", user.id)
      .maybeSingle();
    if (taken) return { ok: false, error: "このユーザー名は既に使われています", fieldErrors: { username: "このユーザー名は既に使われています" } };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      username: parsed.data.username,
      display_name: parsed.data.display_name,
      bio: parsed.data.bio || null,
      website: parsed.data.website || null,
      avatar_url: avatar || null,
      is_library_public: parsed.data.is_library_public,
    })
    .eq("id", user.id);
  if (error) return { ok: false, error: dbErrorMessage(error, "プロフィールの更新に失敗しました") };

  revalidatePath("/", "layout");
  return { ok: true, data: { username: parsed.data.username } };
}
