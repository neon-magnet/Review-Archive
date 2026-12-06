/**
 * ローカル Supabase に対する RLS・トリガーの統合テスト。
 * 事前に `npx supabase start`（seed 適用済み）が必要。
 * 環境変数が無い場合はスキップする。
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const enabled = Boolean(url && key);

type Client = SupabaseClient<Database>;

function anon(): Client {
  return createClient<Database>(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function signIn(email: string): Promise<{ client: Client; userId: string }> {
  const client = anon();
  const { data, error } = await client.auth.signInWithPassword({ email, password: "password123" });
  if (error || !data.user) throw error ?? new Error("sign in failed");
  return { client, userId: data.user.id };
}

describe.skipIf(!enabled)("RLS / triggers (local Supabase)", () => {
  let demo: Awaited<ReturnType<typeof signIn>>;
  let aoi: Awaited<ReturnType<typeof signIn>>;
  let ren: Awaited<ReturnType<typeof signIn>>; // 一般ユーザー（demo は管理者）
  let workId: string;

  beforeAll(async () => {
    demo = await signIn("demo@example.com");
    aoi = await signIn("aoi@example.com");
    ren = await signIn("ren@example.com");
    const { data, error } = await aoi.client.rpc("save_work", {
      p_work_id: null as unknown as string,
      p_work: { media_type: "novel", title: `統合テスト作品 ${Date.now()}`, aliases: ["Integration"], status: "completed", details: { pages: 100 } },
      p_creators: [{ name: "統合テスト作者", role: "author" }],
      p_tags: ["統合テスト"],
    });
    if (error) throw error;
    workId = data;
  });

  afterAll(async () => {
    if (workId) await aoi.client.from("works").delete().eq("id", workId);
  });

  it("未ログインでは作品を作成できない", async () => {
    const { error } = await anon().from("works").insert({ media_type: "manga", title: "x" });
    expect(error?.code).toBe("42501");
  });

  it("save_work で制作者・タグ・検索用テキストが登録される", async () => {
    const { data } = await anon()
      .from("works")
      .select("search_text, work_creators(role, creators(name)), work_tags(tags(name)), work_stats(review_count)")
      .eq("id", workId)
      .single();
    expect(data?.search_text).toContain("統合テスト作者");
    expect(data?.search_text).toContain("integration");
    expect(data?.work_creators[0].creators?.name).toBe("統合テスト作者");
    expect(data?.work_tags[0].tags?.name).toBe("統合テスト");
    expect(data?.work_stats?.review_count).toBe(0);
  });

  it("他人が登録した作品は（管理者以外）編集・削除できない", async () => {
    const { error } = await ren.client.rpc("save_work", {
      p_work_id: workId,
      p_work: { media_type: "novel", title: "乗っ取り" },
    });
    expect(error?.code).toBe("42501");
    const { data } = await ren.client.from("works").delete().eq("id", workId).select("id");
    expect(data).toEqual([]);
  });

  it("管理者は他人の作品も編集できる", async () => {
    const { data: before } = await anon().from("works").select("title").eq("id", workId).single();
    const { error } = await demo.client.rpc("save_work", {
      p_work_id: workId,
      p_work: { media_type: "novel", title: before!.title, aliases: ["Integration"], status: "completed" },
      p_creators: [{ name: "統合テスト作者", role: "author" }],
      p_tags: ["統合テスト"],
    });
    expect(error).toBeNull();
  });

  it("created_by は変更できない", async () => {
    const { error } = await aoi.client.from("works").update({ created_by: demo.userId } as never).eq("id", workId);
    expect(error).not.toBeNull();
  });

  it("レビュー投稿で集計が更新され、ライブラリに「完了」で追加される", async () => {
    const { data: review, error } = await demo.client
      .from("reviews")
      .insert({ work_id: workId, user_id: demo.userId, rating: 8, body: "統合テストのレビュー" })
      .select("id")
      .single();
    expect(error).toBeNull();

    const { data: stats } = await anon().from("work_stats").select("*").eq("work_id", workId).single();
    expect(stats?.review_count).toBe(1);
    expect(Number(stats?.rating_avg)).toBe(8);
    expect(stats?.library_count).toBe(1);

    const { data: entry } = await demo.client.from("library_entries").select("status").eq("work_id", workId).eq("user_id", demo.userId).single();
    expect(entry?.status).toBe("completed");

    // 同じ作品に2つ目のレビューは不可
    const dup = await demo.client.from("reviews").insert({ work_id: workId, user_id: demo.userId, rating: 3 });
    expect(dup.error?.code).toBe("23505");

    // 他人のレビューは更新できない（0件更新）
    const { data: updated } = await aoi.client.from("reviews").update({ rating: 1 }).eq("id", review!.id).select("id");
    expect(updated).toEqual([]);
  });

  it("他人になりすましてレビューを書けない", async () => {
    const { error } = await demo.client.from("reviews").insert({ work_id: workId, user_id: aoi.userId, rating: 1 });
    expect(error?.code).toBe("42501");
  });

  it("いいね・コメントで通知が作成され、本人以外は通知を読めない", async () => {
    const { data: review } = await demo.client.from("reviews").select("id").eq("work_id", workId).eq("user_id", demo.userId).single();
    await aoi.client.from("review_likes").insert({ review_id: review!.id, user_id: aoi.userId });
    await aoi.client.from("review_comments").insert({ review_id: review!.id, user_id: aoi.userId, body: "統合テストのコメント" });

    const { data: mine } = await demo.client.from("notifications").select("type").eq("review_id", review!.id);
    expect(mine?.map((n) => n.type).sort()).toEqual(["review_comment", "review_like"]);

    const { data: others } = await aoi.client.from("notifications").select("id").eq("recipient_id", demo.userId);
    expect(others).toEqual([]);

    // 通知の受信者は変更できない（is_read のみ更新可）
    const tamper = await demo.client.from("notifications").update({ recipient_id: aoi.userId } as never).eq("review_id", review!.id);
    expect(tamper.error).not.toBeNull();
  });

  it("非公開ライブラリは本人以外から見えない", async () => {
    await aoi.client.from("library_entries").upsert({ user_id: aoi.userId, work_id: workId, status: "planned" });
    await aoi.client.from("profiles").update({ is_library_public: false }).eq("id", aoi.userId);
    try {
      const { data: fromDemo } = await demo.client.from("library_entries").select("work_id").eq("user_id", aoi.userId);
      expect(fromDemo).toEqual([]);
      const { data: fromSelf } = await aoi.client.from("library_entries").select("work_id").eq("user_id", aoi.userId);
      expect(fromSelf!.length).toBeGreaterThan(0);
    } finally {
      await aoi.client.from("profiles").update({ is_library_public: true }).eq("id", aoi.userId);
    }
  });

  it("ユーザーは自分の role を変更できない", async () => {
    const { error } = await aoi.client.from("profiles").update({ role: "admin" } as never).eq("id", aoi.userId);
    expect(error).not.toBeNull();
    const { data } = await anon().from("profiles").select("role").eq("id", aoi.userId).single();
    expect(data?.role).toBe("user");
  });

  it("自分自身はフォローできない", async () => {
    const { error } = await demo.client.from("follows").insert({ follower_id: demo.userId, following_id: demo.userId });
    expect(error).not.toBeNull();
  });

  it("ランキング RPC は補正スコア順で返す", async () => {
    const { data, error } = await anon().rpc("get_rankings", { p_min_reviews: 2, p_limit: 10 });
    expect(error).toBeNull();
    const scores = (data ?? []).map((r) => Number(r.score));
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect((data ?? []).every((r) => r.review_count >= 2)).toBe(true);
  });

  it("ストレージは自分のフォルダにのみアップロードできる", async () => {
    const file = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" });
    const own = await demo.client.storage.from("avatars").upload(`${demo.userId}/it-${Date.now()}.png`, file);
    expect(own.error).toBeNull();
    const other = await demo.client.storage.from("avatars").upload(`${aoi.userId}/it-${Date.now()}.png`, file);
    expect(other.error).not.toBeNull();
    if (own.data) await demo.client.storage.from("avatars").remove([own.data.path]);
  });
});
