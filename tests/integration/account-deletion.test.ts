/**
 * アカウント削除（delete_my_account）の統合テスト。
 */
import { describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const enabled = Boolean(url && key);
const client = () => createClient<Database>(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });

describe.skipIf(!enabled)("アカウント削除", () => {
  it("本人がユーザー名を確認入力すると、プロフィールとコンテンツが削除される", async () => {
    const username = `del_${Date.now().toString(36)}`;
    const email = `${username}@example.com`;
    const c = client();
    const { data: signUp, error } = await c.auth.signUp({ email, password: "password123", options: { data: { username, display_name: "削除テスト" } } });
    expect(error).toBeNull();
    expect(signUp.session).not.toBeNull();
    const uid = signUp.user!.id;

    const { data: work } = await client().from("works").select("id").limit(1).single();
    expect((await c.rpc("save_review", { p_work_id: work!.id, p_review: { body: "削除されるレビュー", overall_score: 5, status: "published" } })).error).toBeNull();

    // 未ログインでは呼べない
    expect((await client().rpc("delete_my_account", { p_confirm_username: username })).error).not.toBeNull();
    // ユーザー名が違うと削除されない
    const wrong = await c.rpc("delete_my_account", { p_confirm_username: "someone_else" });
    expect(wrong.error?.hint).toBe("ユーザー名が一致しません");
    // dry run は削除しない
    expect((await c.rpc("delete_my_account", { p_confirm_username: username, p_dry_run: true })).error).toBeNull();
    expect((await client().from("profiles").select("id").eq("id", uid)).data).toHaveLength(1);

    expect((await c.rpc("delete_my_account", { p_confirm_username: username.toUpperCase() })).error).toBeNull();
    expect((await client().from("profiles").select("id").eq("id", uid)).data).toHaveLength(0);
    expect((await client().from("reviews").select("id").eq("user_id", uid)).data).toHaveLength(0);
    const relogin = await client().auth.signInWithPassword({ email, password: "password123" });
    expect(relogin.error).not.toBeNull();
  });

  it("他に管理者がいない場合、最後の管理者は削除できない", async () => {
    const c = client();
    const { data } = await c.auth.signInWithPassword({ email: "demo@example.com", password: "password123" });
    expect(data.user).not.toBeNull();
    const { data: admins } = await c.from("profiles").select("id").eq("role", "admin");
    const res = await c.rpc("delete_my_account", { p_confirm_username: "demo", p_dry_run: true });
    if ((admins ?? []).length <= 1) expect(res.error?.hint).toBe("他に管理者がいないため削除できません");
    else expect(res.error).toBeNull();
  });
});
