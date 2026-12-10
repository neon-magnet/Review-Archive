"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
  type ForgotPasswordValues,
  type LoginValues,
  type ResetPasswordValues,
  type SignupValues,
} from "@/lib/validations/auth";
import { getSiteUrl } from "@/lib/env";
import { getEnabledOAuthProviders, isOAuthProvider } from "@/lib/oauth";
import { type ActionResult, dbErrorMessage, zodFieldErrors } from "./types";

function safeNext(next: string | null | undefined): string {
  // オープンリダイレクト対策: アプリ内の相対パスのみ許可
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}

export async function login(values: LoginValues, next?: string): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    const message =
      error.code === "email_not_confirmed"
        ? "メールアドレスの確認が完了していません。確認メールのリンクを開いてください"
        : "メールアドレスまたはパスワードが正しくありません";
    return { ok: false, error: message };
  }
  revalidatePath("/", "layout");
  redirect(safeNext(next));
}

export async function signup(values: SignupValues): Promise<ActionResult<{ needsConfirmation: boolean }>> {
  const parsed = signupSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };

  const supabase = await createClient();
  const { data: taken } = await supabase.from("profiles").select("id").ilike("username", parsed.data.username).maybeSingle();
  if (taken) return { ok: false, error: "このユーザー名は既に使われています", fieldErrors: { username: "このユーザー名は既に使われています" } };

  const h = await headers();
  const origin = h.get("origin") ?? getSiteUrl();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      data: { username: parsed.data.username, display_name: parsed.data.display_name },
    },
  });
  if (error) {
    const message =
      error.code === "user_already_exists" || error.code === "email_exists"
        ? "このメールアドレスは既に登録されています"
        : error.code === "weak_password"
          ? "パスワードが弱すぎます。別のパスワードを指定してください"
          : `登録に失敗しました: ${error.message}`;
    return { ok: false, error: message };
  }

  if (data.session) {
    revalidatePath("/", "layout");
    redirect("/");
  }
  return { ok: true, data: { needsConfirmation: true } };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}

/** パスワード再設定メールの送信（登録の有無は応答から判別できないようにする） */
export async function requestPasswordReset(values: ForgotPasswordValues): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };
  const supabase = await createClient();
  const h = await headers();
  const origin = h.get("origin") ?? getSiteUrl();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });
  if (error && error.status === 429) {
    return { ok: false, error: "送信回数の上限に達しました。しばらく待ってから再度お試しください" };
  }
  return { ok: true };
}

/** 再設定リンクからログインした状態で新しいパスワードを設定 */
export async function updatePassword(values: ResetPasswordValues): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "入力内容を確認してください", fieldErrors: zodFieldErrors(parsed.error.issues) };
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return { ok: false, error: "リンクの有効期限が切れています。もう一度再設定メールを送信してください" };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    const message =
      error.code === "same_password"
        ? "現在と異なるパスワードを指定してください"
        : error.code === "weak_password"
          ? "パスワードが弱すぎます"
          : "パスワードの更新に失敗しました";
    return { ok: false, error: message };
  }
  return { ok: true };
}

/** メール確認メールの再送信 */
export async function resendConfirmation(values: ForgotPasswordValues): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "メールアドレスを確認してください" };
  const supabase = await createClient();
  const h = await headers();
  const origin = h.get("origin") ?? getSiteUrl();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error && error.status === 429) return { ok: false, error: "しばらく待ってから再度お試しください" };
  return { ok: true };
}

/** OAuth ログインの開始。Supabase の認可 URL へリダイレクトする（PKCE） */
export async function signInWithOAuthProvider(provider: string, next?: string): Promise<ActionResult> {
  if (!isOAuthProvider(provider) || !getEnabledOAuthProviders().includes(provider)) {
    return { ok: false, error: "このログイン方法は利用できません" };
  }
  const supabase = await createClient();
  const h = await headers();
  const origin = h.get("origin") ?? getSiteUrl();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext(next))}` },
  });
  if (error || !data.url) return { ok: false, error: "ログインを開始できませんでした。時間をおいて再度お試しください" };
  redirect(data.url);
}

/** アカウント削除。本人のアップロード画像を削除してから DB 側で auth.users を削除する */
export async function deleteMyAccount(confirmUsername: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims.sub;
  if (!uid) return { ok: false, error: "ログインしてください" };

  const { data: profile } = await supabase.from("profiles").select("username").eq("id", uid).single();
  if (!profile || profile.username.toLowerCase() !== confirmUsername.trim().toLowerCase()) {
    return { ok: false, error: "ユーザー名が一致しません" };
  }

  const check = await supabase.rpc("delete_my_account", { p_confirm_username: confirmUsername.trim(), p_dry_run: true });
  if (check.error) return { ok: false, error: check.error.hint || dbErrorMessage(check.error, "アカウントを削除できませんでした") };

  // 本人フォルダのアバター・レビュー画像を削除（RLS で本人のファイルのみ削除可能）
  for (const bucket of ["avatars", "review-images"] as const) {
    for (let i = 0; i < 20; i++) {
      const { data: files } = await supabase.storage.from(bucket).list(uid, { limit: 100 });
      const paths = (files ?? []).filter((f) => f.id).map((f) => `${uid}/${f.name}`);
      if (paths.length === 0) break;
      const { error } = await supabase.storage.from(bucket).remove(paths);
      if (error) return { ok: false, error: "画像の削除に失敗しました。時間をおいて再度お試しください" };
    }
  }

  const { error } = await supabase.rpc("delete_my_account", { p_confirm_username: confirmUsername.trim() });
  if (error) {
    return { ok: false, error: error.hint || dbErrorMessage(error, "アカウントを削除できませんでした") };
  }
  await supabase.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect("/account-deleted");
}
