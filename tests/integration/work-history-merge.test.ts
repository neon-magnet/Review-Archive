/**
 * 作品の編集履歴（work_revisions）と重複統合（admin_merge_works）の統合テスト。
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const enabled = Boolean(url && key);

type Client = SupabaseClient<Database>;
const anon = (): Client => createClient<Database>(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });

async function signIn(email: string) {
  const client = anon();
  const { data, error } = await client.auth.signInWithPassword({ email, password: "password123" });
  if (error || !data.user) throw error ?? new Error("sign in failed");
  return { client, userId: data.user.id };
}

describe.skipIf(!enabled)("作品の編集履歴と重複統合", () => {
  let demo: Awaited<ReturnType<typeof signIn>>; // 管理者
  let aoi: Awaited<ReturnType<typeof signIn>>;
  let ren: Awaited<ReturnType<typeof signIn>>;
  const stamp = Date.now();
  const titleA = `履歴テスト作品 ${stamp}`;
  const titleB = `履歴テスト作品（重複） ${stamp}`;
  let workA = "";
  let workB = "";

  beforeAll(async () => {
    [demo, aoi, ren] = await Promise.all(["demo", "aoi", "ren"].map((u) => signIn(`${u}@example.com`)));
  });

  afterAll(async () => {
    for (const id of [workA, workB]) if (id) await demo.client.from("works").delete().eq("id", id);
  });

  async function revisions(workId: string) {
    const { data } = await anon().from("work_revisions").select("action, snapshot, editor_id").eq("work_id", workId).order("created_at");
    return data ?? [];
  }

  it("作成・更新のたびに履歴が残り、変更のない保存は記録しない", async () => {
    const created = await aoi.client.rpc("save_work", {
      p_work_id: null as unknown as string,
      p_work: { category: "manga", title: titleA, status: "ongoing", metadata: {} },
      p_creators: [{ name: "履歴テスト作者", role: "author" }],
    });
    expect(created.error).toBeNull();
    workA = created.data!;
    expect((await revisions(workA)).map((r) => r.action)).toEqual(["create"]);

    const work = { category: "manga", title: `${titleA} 改`, status: "ongoing", metadata: { volumes: 3 } };
    expect((await aoi.client.rpc("save_work", { p_work_id: workA, p_work: work, p_creators: [{ name: "履歴テスト作者", role: "author" }] })).error).toBeNull();
    expect((await aoi.client.rpc("save_work", { p_work_id: workA, p_work: work, p_creators: [{ name: "履歴テスト作者", role: "author" }] })).error).toBeNull();

    const revs = await revisions(workA);
    expect(revs.map((r) => r.action)).toEqual(["create", "update"]);
    expect((revs[1].snapshot as { title: string }).title).toBe(`${titleA} 改`);
    expect(revs[1].editor_id).toBe(aoi.userId);
    expect((revs[1].snapshot as { creators: unknown[] }).creators).toEqual([{ name: "履歴テスト作者", role: "author" }]);
  });

  it("履歴はクライアントから直接書き込めず、他人の作品には記録できない", async () => {
    const insert = await aoi.client.from("work_revisions").insert({ work_id: workA, action: "update", snapshot: {} });
    expect(insert.error).not.toBeNull();
    const rpc = await ren.client.rpc("record_work_revision", { p_work_id: workA, p_action: "update" });
    expect(rpc.error).not.toBeNull();
  });

  it("編集権限のあるユーザーは過去の版に戻せる（他人は不可・同じ内容は不可）", async () => {
    const { data: revs } = await anon().from("work_revisions").select("id, action").eq("work_id", workA).order("created_at");
    const first = revs![0];
    expect(first.action).toBe("create");

    expect((await ren.client.rpc("restore_work_revision", { p_revision_id: first.id })).error).not.toBeNull();
    expect((await aoi.client.rpc("restore_work_revision", { p_revision_id: first.id })).error).toBeNull();

    const { data: work } = await anon().from("works").select("title, metadata, work_creators(creator:creators(name))").eq("id", workA).single();
    expect(work?.title).toBe(titleA);
    expect(work?.metadata).toEqual({});
    expect(work?.work_creators.map((c) => c.creator?.name)).toEqual(["履歴テスト作者"]);

    const latest = await revisions(workA);
    expect(latest.at(-1)?.action).toBe("restore");
    expect(latest.at(-1)?.editor_id).toBe(aoi.userId);

    // 既に同じ内容なら記録しない
    const again = await aoi.client.rpc("restore_work_revision", { p_revision_id: first.id });
    expect(again.error?.hint).toBe("現在の内容と同じです");
    expect(await revisions(workA)).toHaveLength(latest.length);
  });

  it("一般ユーザーは作品を統合できない", async () => {
    const created = await ren.client.rpc("save_work", {
      p_work_id: null as unknown as string,
      p_work: { category: "manga", title: titleB, original_title: "History Test", status: "ongoing", metadata: {} },
      p_tags: ["統合テストタグ"],
    });
    expect(created.error).toBeNull();
    workB = created.data!;
    const { error } = await ren.client.rpc("admin_merge_works", { p_source: workB, p_target: workA });
    expect(error).not.toBeNull();
    expect((await anon().from("works").select("id").eq("id", workB)).data).toHaveLength(1);
  });

  it("管理者が統合するとレビュー・ライブラリ・タグ・別名が移り、旧 ID は転送される", async () => {
    // ren は両方の作品にレビュー（重複）、aoi は統合元のみ
    expect((await ren.client.rpc("save_review", { p_work_id: workA, p_review: { body: "A への感想", overall_score: 6, status: "published" } })).error).toBeNull();
    expect((await ren.client.rpc("save_review", { p_work_id: workB, p_review: { body: "B への感想（新しい）", overall_score: 9, status: "published" } })).error).toBeNull();
    expect((await aoi.client.rpc("save_review", { p_work_id: workB, p_review: { body: "B へのレビュー", overall_score: 7, status: "published" } })).error).toBeNull();
    expect((await aoi.client.from("favorites").insert({ user_id: aoi.userId, work_id: workB })).error).toBeNull();

    const { data, error } = await demo.client.rpc("admin_merge_works", { p_source: workB, p_target: workA });
    expect(error).toBeNull();
    expect(data).toMatchObject({ conflicts: 1 });

    expect((await anon().from("works").select("id").eq("id", workB)).data).toHaveLength(0);
    const { data: redirect } = await anon().from("work_redirects").select("target_id, source_title").eq("source_id", workB).single();
    expect(redirect).toEqual({ target_id: workA, source_title: titleB });

    // ren のレビューは新しい方（B のもの）が残り、A の内容はレビュー履歴に保存される
    const { data: renReviews } = await ren.client.from("reviews").select("id, body, work_id").eq("user_id", ren.userId).in("work_id", [workA, workB]);
    expect(renReviews).toHaveLength(1);
    expect(renReviews![0]).toMatchObject({ body: "B への感想（新しい）", work_id: workA });
    const { data: revs } = await ren.client.from("review_revisions").select("body").eq("review_id", renReviews![0].id);
    expect(revs?.map((r) => r.body)).toContain("A への感想");

    const { data: aoiReview } = await anon().from("reviews").select("work_id").eq("user_id", aoi.userId).eq("work_id", workA);
    expect(aoiReview).toHaveLength(1);
    expect((await anon().from("favorites").select("work_id").eq("user_id", aoi.userId).eq("work_id", workA)).data).toHaveLength(1);

    const { data: stats } = await anon().from("work_stats").select("review_count, favorite_count").eq("work_id", workA).single();
    expect(stats).toMatchObject({ review_count: 2, favorite_count: 1 });

    const { data: merged } = await anon().from("works").select("aliases, original_title, work_tags(tag:tags(name))").eq("id", workA).single();
    expect(merged?.aliases).toContain(titleB);
    expect(merged?.original_title).toBe("History Test");
    expect(merged?.work_tags.map((t) => t.tag?.name)).toContain("統合テストタグ");

    const actions = (await revisions(workA)).map((r) => r.action);
    expect(actions.at(-1)).toBe("merge");

    // 統合後の作品は統合元の名前でも検索できる
    const { data: found } = await anon().rpc("search_works", { p_q: "重複", p_limit: 50 });
    expect(found?.map((w) => w.id)).toContain(workA);
    workB = "";
  });
});
