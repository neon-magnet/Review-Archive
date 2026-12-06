import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PROFILE_COLUMNS, type CurrentUser } from "./types";

/**
 * 現在のログインユーザー（リクエスト内でキャッシュ）。
 * getClaims() で JWT を検証してからプロフィールを取得する。
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;

  const { data: profile } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", data.claims.sub).maybeSingle();
  if (!profile) return null;

  return {
    id: data.claims.sub,
    email: typeof data.claims.email === "string" ? data.claims.email : null,
    profile,
    isAdmin: profile.role === "admin" && !profile.suspended_at,
    isSuspended: Boolean(profile.suspended_at),
  };
});

/** ログイン必須ページ用。未ログインならログイン画面へ */
export async function requireUser(next?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return user;
}

/** 管理者ページ用。権限が無ければトップへ（権限の最終判定は DB 側の is_admin()） */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser("/admin");
  if (!user.isAdmin) redirect("/");
  return user;
}
