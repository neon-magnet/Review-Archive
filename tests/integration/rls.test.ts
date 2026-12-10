/**
 * ローカル Supabase に対する RLS・トリガー・RPC の統合テスト。
 * 事前に `npx supabase start`（seed 適用済み）が必要。
 * 環境変数（NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY）が無い場合はスキップする。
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

describe.skipIf(!enabled)("RLS / triggers / RPC (local Supabase)", () => {
  let demo: Awaited<ReturnType<typeof signIn>>; // 管理者
  let aoi: Awaited<ReturnType<typeof signIn>>;
  let ren: Awaited<ReturnType<typeof signIn>>;
  let mio: Awaited<ReturnType<typeof signIn>>;
  let workId: string;
  let demoReviewId: string;

  beforeAll(async () => {
    [demo, aoi, ren, mio] = await Promise.all(
      ["demo", "aoi", "ren", "mio"].map((u) => signIn(`${u}@example.com`)),
    );
    const { data, error } = await aoi.client.rpc("save_work", {
      p_work_id: null as unknown as string,
      p_work: { category: "novel", title: `統合テスト作品 ${Date.now()}`, aliases: ["Integration"], status: "completed", metadata: { pages: 100 } },
      p_creators: [{ name: "統合テスト作者", role: "author" }],
      p_tags: ["統合テスト"],
    });
    if (error) throw error;
    workId = data;
  });

  afterAll(async () => {
    if (workId) await demo.client.from("works").delete().eq("id", workId);
  });

  describe("作品", () => {
    it("未ログインでは作品を作成できない", async () => {
      const { error } = await anon().from("works").insert({ category: "manga", title: "x" });
      expect(error).not.toBeNull();
    });

    it("save_work で制作者・タグ・検索用テキストが登録される", async () => {
      const { data } = await anon()
        .from("works")
        .select("title, work_creators(role, creator:creators(name)), work_tags(tag:tags(name)), stats:work_stats(review_count)")
        .eq("id", workId)
        .single();
      expect(data?.work_creators[0].creator?.name).toBe("統合テスト作者");
      expect(data?.work_tags[0].tag?.name).toBe("統合テスト");
      const { data: found } = await anon().rpc("search_works", { p_q: "Integration" });
      expect(found?.some((w) => w.id === workId)).toBe(true);
      const { data: byCreator } = await anon().rpc("search_works", { p_creator: "統合テスト作者" });
      expect(byCreator?.some((w) => w.id === workId)).toBe(true);
    });

    it("他人が登録した作品は（管理者以外）編集・削除できない", async () => {
      const { error } = await ren.client.rpc("save_work", { p_work_id: workId, p_work: { category: "novel", title: "乗っ取り" } });
      expect(error?.code).toBe("42501");
      const { data } = await ren.client.from("works").delete().eq("id", workId).select("id");
      expect(data).toEqual([]);
    });

    it("管理者は他人の作品も編集できる", async () => {
      const { data: before } = await anon().from("works").select("title").eq("id", workId).single();
      const { error } = await demo.client.rpc("save_work", {
        p_work_id: workId,
        p_work: { category: "novel", title: before!.title, aliases: ["Integration"], status: "completed" },
        p_creators: [{ name: "統合テスト作者", role: "author" }],
        p_tags: ["統合テスト"],
      });
      expect(error).toBeNull();
    });

    it("created_by・外部データ・サンプルフラグは直接変更できない", async () => {
      for (const patch of [{ created_by: demo.userId }, { external_source: "tmdb" }, { is_sample: true }]) {
        const { error } = await aoi.client.from("works").update(patch as never).eq("id", workId);
        expect(error).not.toBeNull();
      }
    });
  });

  describe("レビュー", () => {
    it("公開すると集計が更新され、ライブラリに「完了」で追加される。未評価の観点は保存されない", async () => {
      const { data: id, error } = await demo.client.rpc("save_review", {
        p_work_id: workId,
        p_review: { title: "統合テスト", body: "統合テストのレビュー", overall_score: 8, is_spoiler: false, status: "published" },
        p_scores: { story: 9, sound: 0 },
        p_tags: ["テストタグ"],
      });
      expect(error).toBeNull();
      demoReviewId = id!;

      const { data: stats } = await anon().from("work_stats").select("*").eq("work_id", workId).single();
      expect(stats?.review_count).toBe(1);
      expect(Number(stats?.score_avg)).toBe(8);

      const { data: entry } = await demo.client.from("library_items").select("status, completed_at").eq("work_id", workId).eq("user_id", demo.userId).single();
      expect(entry?.status).toBe("completed");
      expect(entry?.completed_at).not.toBeNull();

      const { data: scores } = await anon().from("review_scores").select("aspect, score").eq("review_id", demoReviewId).order("aspect");
      expect(scores).toEqual([
        { aspect: "sound", score: 0 },
        { aspect: "story", score: 9 },
      ]);
    });

    it("0〜10 以外の点数・公開時の未評価は拒否される", async () => {
      const bad = await aoi.client.rpc("save_review", {
        p_work_id: workId,
        p_review: { body: "x", overall_score: 11, status: "published" },
      });
      expect(bad.error).not.toBeNull();
      const unrated = await aoi.client.rpc("save_review", { p_work_id: workId, p_review: { body: "x", overall_score: null, status: "published" } });
      expect(unrated.error).not.toBeNull();
    });

    it("同じ作品に 2 つ目のレビューは作れない", async () => {
      const dup = await demo.client.from("reviews").insert({ work_id: workId, user_id: demo.userId, overall_score: 3, status: "published" });
      expect(dup.error).not.toBeNull();
    });

    it("他人のレビューは更新・削除できない（0 件）", async () => {
      const { data: updated } = await aoi.client.from("reviews").update({ overall_score: 1 }).eq("id", demoReviewId).select("id");
      expect(updated).toEqual([]);
      const { data: deleted } = await aoi.client.from("reviews").delete().eq("id", demoReviewId).select("id");
      expect(deleted).toEqual([]);
      const { data: still } = await anon().from("reviews").select("overall_score").eq("id", demoReviewId).single();
      expect(still?.overall_score).toBe(8);
    });

    it("いいね数・コメント数は直接書き換えられない", async () => {
      const { error } = await demo.client.from("reviews").update({ like_count: 999 } as never).eq("id", demoReviewId);
      expect(error).not.toBeNull();
    });

    it("他人になりすましてレビューを書けない", async () => {
      const { error } = await demo.client.from("reviews").insert({ work_id: workId, user_id: aoi.userId, overall_score: 1, status: "published" });
      expect(error).not.toBeNull();
    });

    it("下書き・非公開レビューは本人以外から見えない", async () => {
      const { data: draftId, error } = await ren.client.rpc("save_review", {
        p_work_id: workId,
        p_review: { body: "下書き", overall_score: null, status: "draft" },
      });
      expect(error).toBeNull();
      const { data: fromAnon } = await anon().from("reviews").select("id").eq("id", draftId!);
      expect(fromAnon).toEqual([]);
      const { data: fromAoi } = await aoi.client.from("reviews").select("id").eq("id", draftId!);
      expect(fromAoi).toEqual([]);
      const { data: fromSelf } = await ren.client.from("reviews").select("id").eq("id", draftId!);
      expect(fromSelf).toHaveLength(1);

      await ren.client.rpc("save_review", { p_work_id: workId, p_review: { body: "非公開", overall_score: 5, status: "private" } });
      const { data: priv } = await aoi.client.from("reviews").select("id").eq("id", draftId!);
      expect(priv).toEqual([]);
      // 非公開レビューは集計に含めない
      const { data: stats } = await anon().from("work_stats").select("review_count").eq("work_id", workId).single();
      expect(stats?.review_count).toBe(1);
      await ren.client.from("reviews").delete().eq("id", draftId!);
    });
  });

  describe("いいね・コメント・通知", () => {
    it("自分のレビューにはいいねできない", async () => {
      const { error } = await demo.client.from("review_likes").insert({ review_id: demoReviewId, user_id: demo.userId });
      expect(error).not.toBeNull();
    });

    it("いいね・コメント・返信で通知が作成され、本人以外は通知を読めない", async () => {
      const { data: before } = await anon().from("reviews").select("updated_at").eq("id", demoReviewId).single();
      expect((await aoi.client.from("review_likes").insert({ review_id: demoReviewId, user_id: aoi.userId })).error).toBeNull();
      const { data: comment } = await aoi.client
        .from("comments")
        .insert({ review_id: demoReviewId, user_id: aoi.userId, body: "統合テストのコメント" })
        .select("id")
        .single();
      expect(comment).not.toBeNull();
      await demo.client.from("comments").insert({ review_id: demoReviewId, user_id: demo.userId, body: "返信です", parent_id: comment!.id });

      const { data: mine } = await demo.client.from("notifications").select("type").eq("review_id", demoReviewId);
      expect(mine?.map((n) => n.type).sort()).toEqual(["review_comment", "review_like"]);
      const { data: reply } = await aoi.client.from("notifications").select("type").eq("review_id", demoReviewId);
      expect(reply?.map((n) => n.type)).toEqual(["comment_reply"]);

      const { data: others } = await aoi.client.from("notifications").select("id").eq("user_id", demo.userId);
      expect(others).toEqual([]);

      const { data: review } = await anon().from("reviews").select("like_count, comment_count").eq("id", demoReviewId).single();
      expect(review).toEqual({ like_count: 1, comment_count: 2 });
      // 集計の更新では「編集済み」にならない
      const { data: after } = await anon().from("reviews").select("updated_at").eq("id", demoReviewId).single();
      expect(after?.updated_at).toBe(before?.updated_at);
    });

    it("通知の宛先は変更できない", async () => {
      const tamper = await demo.client.from("notifications").update({ user_id: aoi.userId } as never).eq("review_id", demoReviewId);
      expect(tamper.error).not.toBeNull();
    });

    it("ブロックされたユーザーはいいね・コメント・フォローできない", async () => {
      expect((await demo.client.from("user_blocks").insert({ blocker_id: demo.userId, blocked_id: mio.userId })).error).toBeNull();
      try {
        expect((await mio.client.from("review_likes").insert({ review_id: demoReviewId, user_id: mio.userId })).error).not.toBeNull();
        expect((await mio.client.from("comments").insert({ review_id: demoReviewId, user_id: mio.userId, body: "x" })).error).not.toBeNull();
        expect((await mio.client.from("follows").insert({ follower_id: mio.userId, following_id: demo.userId })).error).not.toBeNull();
      } finally {
        await demo.client.from("user_blocks").delete().eq("blocker_id", demo.userId).eq("blocked_id", mio.userId);
      }
    });
  });

  describe("プライバシー", () => {
    it("非公開プロフィールの自己紹介・レビュー・ライブラリは本人以外から見えない", async () => {
      await aoi.client.from("library_items").insert({ user_id: aoi.userId, work_id: workId, status: "planned" });
      await aoi.client.from("profiles").update({ is_public: false }).eq("id", aoi.userId);
      try {
        const { data: lib } = await demo.client.from("library_items").select("work_id").eq("user_id", aoi.userId);
        // demo は管理者なので閲覧可。一般ユーザー ren で確認する
        expect(lib!.length).toBeGreaterThan(0);
        const { data: fromRen } = await ren.client.from("library_items").select("work_id").eq("user_id", aoi.userId);
        expect(fromRen).toEqual([]);
        const { data: reviews } = await anon().from("reviews").select("id").eq("user_id", aoi.userId);
        expect(reviews).toEqual([]);
        const { data: details } = await ren.client.rpc("get_profile_details", { p_id: aoi.userId });
        expect(details?.[0]?.can_view).toBe(false);
        expect(details?.[0]?.bio ?? null).toBeNull();
        const { data: stats } = await ren.client.rpc("get_user_stats", { p_user: aoi.userId });
        expect(stats ?? null).toBeNull();
        const { data: fromSelf } = await aoi.client.from("library_items").select("work_id").eq("user_id", aoi.userId);
        expect(fromSelf!.length).toBeGreaterThan(0);
      } finally {
        await aoi.client.from("profiles").update({ is_public: true }).eq("id", aoi.userId);
        await aoi.client.from("library_items").delete().eq("user_id", aoi.userId).eq("work_id", workId);
      }
    });

    it("個人メモは他人から読めない（本人は RPC で取得）", async () => {
      await demo.client.from("library_items").update({ personal_note: "秘密のメモ" }).eq("user_id", demo.userId).eq("work_id", workId);
      const { error } = await ren.client.from("library_items").select("personal_note").eq("user_id", demo.userId);
      expect(error).not.toBeNull();
      const { data } = await demo.client.rpc("my_library_notes", { p_work_ids: [workId] });
      expect(data?.[0]?.personal_note).toBe("秘密のメモ");
    });

    it("メールアドレス等はプロフィールから参照できない", async () => {
      const { error } = await anon().from("profiles").select("*").limit(1);
      expect(error).not.toBeNull();
    });
  });

  describe("権限", () => {
    it("ユーザーは自分の role・停止状態を変更できない", async () => {
      expect((await aoi.client.from("profiles").update({ role: "admin" } as never).eq("id", aoi.userId)).error).not.toBeNull();
      expect((await aoi.client.from("profiles").update({ suspended_at: new Date().toISOString() } as never).eq("id", aoi.userId)).error).not.toBeNull();
      const { data } = await anon().from("profiles").select("role").eq("id", aoi.userId).single();
      expect(data?.role).toBe("user");
    });

    it("管理者用 RPC は一般ユーザーから呼べない", async () => {
      expect((await aoi.client.rpc("admin_usage_stats")).error).not.toBeNull();
      expect((await aoi.client.rpc("admin_set_suspension", { p_user: ren.userId, p_suspend: true })).error).not.toBeNull();
      expect((await demo.client.rpc("admin_usage_stats")).error).toBeNull();
    });

    it("自分自身はフォローできない", async () => {
      const { error } = await demo.client.from("follows").insert({ follower_id: demo.userId, following_id: demo.userId });
      expect(error).not.toBeNull();
    });
  });

  describe("ランキング", () => {
    it("総合ランキングは補正スコア順で、最低レビュー数を満たす作品のみ", async () => {
      const { data: settings } = await anon().from("ranking_settings").select("min_reviews").single();
      const { data, error } = await anon().rpc("get_rankings", { p_kind: "overall", p_limit: 20 });
      expect(error).toBeNull();
      expect(data!.length).toBeGreaterThan(0);
      const scores = data!.map((r) => Number(r.weighted_score));
      expect(scores).toEqual([...scores].sort((a, b) => b - a));
      expect(data!.every((r) => r.review_count >= settings!.min_reviews)).toBe(true);
      expect(data!.map((r) => Number(r.rank))).toEqual(data!.map((_, i) => i + 1));
    });

    it("期間・カテゴリで絞り込める", async () => {
      const { data } = await anon().rpc("get_rankings", { p_kind: "most_reviewed", p_category: "anime", p_period: "all", p_limit: 5 });
      expect(data!.every((r) => r.category === "anime")).toBe(true);
    });
  });

  describe("ストレージ", () => {
    it("自分のフォルダにのみアップロードできる", async () => {
      const file = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" });
      const own = await demo.client.storage.from("avatars").upload(`${demo.userId}/it-${Date.now()}.png`, file);
      expect(own.error).toBeNull();
      const other = await demo.client.storage.from("avatars").upload(`${aoi.userId}/it-${Date.now()}.png`, file);
      expect(other.error).not.toBeNull();
      if (own.data) await demo.client.storage.from("avatars").remove([own.data.path]);
    });

    it("許可されていない形式はアップロードできない", async () => {
      const file = new Blob(["<svg/>"], { type: "image/svg+xml" });
      const res = await demo.client.storage.from("avatars").upload(`${demo.userId}/it-${Date.now()}.svg`, file);
      expect(res.error).not.toBeNull();
    });
  });
});
