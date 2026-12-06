"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { loginSchema, signupSchema, type LoginValues, type SignupValues } from "@/lib/validations/auth";
import { getSiteUrl } from "@/lib/env";
import { type ActionResult, zodFieldErrors } from "./types";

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
