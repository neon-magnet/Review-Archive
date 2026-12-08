/**
 * メディアミックスの作品関係（work_relations）・再帰 CTE（get_work_franchise）・評価比較
 * （franchise_rating_comparison）と、レビューの時点（progress_point）の統合テスト。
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
type User = Awaited<ReturnType<typeof signIn>>;

describe.skipIf(!enabled)("メディアミックスと進捗連動のネタバレ回避", () => {
  let demo: User; // 管理者
  let yuki: User; // 作品の登録者
  let sora: User; // 別作品の登録者
  let hina: User; // 非公開プロフィール
  const stamp = Date.now();
  const ids: Record<string, string> = {};

  async function createWork(user: User, key: string, category: string, title: string) {
    const { data, error } = await user.client.rpc("save_work", {
      p_work_id: null as unknown as string,
      p_work: { category, title: `${title} ${stamp}`, status: "completed", metadata: {} },
    });
    expect(error).toBeNull();
    ids[key] = data!;
    return data!;
  }

  async function relate(user: User, from: string, to: string, type: Database["public"]["Enums"]["work_relation_type"], extra: object = {}) {
    return user.client.from("work_relations").insert({ from_work_id: ids[from], to_work_id: ids[to], type, created_by: user.userId, ...extra }).select("id").maybeSingle();
  }

  beforeAll(async () => {
    [demo, yuki, sora, hina] = await Promise.all(["demo", "yuki", "sora", "hina"].map((u) => signIn(`${u}@example.com`)));
    await createWork(yuki, "manga", "manga", "メディアミックス原作");
    await createWork(yuki, "anime", "anime", "メディアミックスTVアニメ");
    await createWork(yuki, "movie", "movie", "メディアミックス劇場版");
    await createWork(sora, "game", "game", "メディアミックスゲーム");
  });

  afterAll(async () => {
    for (const id of Object.values(ids)) await demo.client.from("works").delete().eq("id", id);
  });

  it("作品の登録者は関係を登録でき、無関係なユーザー・未ログインは登録できない", async () => {
    const ok = await relate(yuki, "anime", "manga", "adaptation", { coverage: "原作1〜5巻に相当", continuation: "続きは原作6巻から" });
    expect(ok.error).toBeNull();
    expect((await relate(yuki, "movie", "anime", "sequel")).error).toBeNull();

    // sora はどちらの作品の登録者でもない
    const denied = await relate(sora, "movie", "manga", "related");
    expect(denied.error?.code).toBe("42501");
    // 未ログイン
    const { error: anonError } = await anon().from("work_relations").insert({ from_work_id: ids.movie, to_work_id: ids.manga, type: "related" });
    expect(anonError).not.toBeNull();
    // 他人を登録者として偽装できない
    const spoof = await yuki.client.from("work_relations").insert({ from_work_id: ids.movie, to_work_id: ids.manga, type: "related", created_by: sora.userId });
    expect(spoof.error?.code).toBe("42501");

    // 自分の作品（ゲーム）と他人の作品（原作）なら登録できる
    expect((await relate(sora, "game", "manga", "adaptation")).error).toBeNull();
  });

  it("同じ 2 作品の関係は向きを問わず 1 本だけで、自己ループは拒否される", async () => {
    expect((await relate(yuki, "manga", "anime", "related")).error?.code).toBe("23505");
    const self = await yuki.client.from("work_relations").insert({ from_work_id: ids.manga, to_work_id: ids.manga, type: "related", created_by: yuki.userId });
    expect(self.error?.code).toBe("23514");
  });

  it("再帰 CTE で関係を両方向にたどり、循環があっても最短距離で 1 回ずつ返す", async () => {
    // ゲーム → 劇場版 の関係を足して 原作-アニメ-劇場版-ゲーム-原作 の循環を作る
    expect((await relate(sora, "game", "movie", "related")).error).toBeNull();

    const { data, error } = await anon().rpc("get_work_franchise", { p_work_id: ids.movie });
    expect(error).toBeNull();
    const depth = Object.fromEntries((data ?? []).map((r) => [r.work_id, r.depth]));
    expect(Object.keys(depth).sort()).toEqual([ids.anime, ids.game, ids.manga, ids.movie].sort());
    expect(depth[ids.movie]).toBe(0);
    expect(depth[ids.anime]).toBe(1);
    expect(depth[ids.game]).toBe(1);
    expect(depth[ids.manga]).toBe(2);
    const manga = data!.find((r) => r.work_id === ids.manga)!;
    expect(manga.path[0]).toBe(ids.movie);
    expect(manga.path.at(-1)).toBe(ids.manga);

    // 深さ 1 に制限すると直接の関係だけ
    const shallow = await anon().rpc("get_work_franchise", { p_work_id: ids.movie, p_max_depth: 1 });
    expect(shallow.data?.map((r) => r.work_id).sort()).toEqual([ids.anime, ids.game, ids.movie].sort());
  });

  it("関係は登録者・作品の登録者・管理者だけが削除できる", async () => {
    const { data: rel } = await anon().from("work_relations").select("id").eq("from_work_id", ids.game).eq("to_work_id", ids.movie).single();
    // yuki は劇場版の登録者なので、sora が登録した関係でも削除できる
    const byOther = await anon().from("work_relations").delete().eq("id", rel!.id).select("id");
    expect(byOther.data ?? []).toHaveLength(0);
    const byYuki = await yuki.client.from("work_relations").delete().eq("id", rel!.id).select("id");
    expect(byYuki.data).toHaveLength(1);
  });

  it("評価比較: 両方を評価した人と片方だけの人を分け、閲覧者が見られる公開レビューだけで集計する", async () => {
    const review = (u: User, work: string, score: number) =>
      u.client.rpc("save_review", { p_work_id: ids[work], p_review: { title: "比較", body: "比較用", overall_score: score, status: "published" } });
    for (const [u, work, score] of [
      [yuki, "anime", 6],
      [yuki, "manga", 8],
      [sora, "manga", 4],
      [demo, "anime", 10],
      [hina, "anime", 2],
      [hina, "manga", 9],
    ] as const) {
      expect((await review(u, work, score)).error).toBeNull();
    }
    const { data: rel } = await anon().from("work_relations").select("id").eq("from_work_id", ids.anime).eq("to_work_id", ids.manga).single();

    // 未ログイン: 非公開プロフィールの hina のレビューは集計に入らない
    const asAnon = (await anon().rpc("franchise_rating_comparison", { p_work_id: ids.manga })).data!.find((c) => c.relation_id === rel!.id)!;
    expect(asAnon.both_count).toBe(1);
    expect(Number(asAnon.both_from_avg)).toBe(6);
    expect(Number(asAnon.both_to_avg)).toBe(8);
    expect(asAnon.from_only_count).toBe(1); // demo（アニメのみ）
    expect(Number(asAnon.from_only_avg)).toBe(10);
    expect(asAnon.to_only_count).toBe(1); // sora（原作のみ）
    expect(Number(asAnon.to_only_avg)).toBe(4);

    // hina 本人には自分のレビューも含めて集計される
    const asHina = (await hina.client.rpc("franchise_rating_comparison", { p_work_id: ids.manga })).data!.find((c) => c.relation_id === rel!.id)!;
    expect(asHina.both_count).toBe(2);
    expect(Number(asHina.both_from_avg)).toBe(4);
    expect(Number(asHina.both_to_avg)).toBe(8.5);
  });

  it("レビューの時点を保存し、単位のないカテゴリ（映画）では記録しない", async () => {
    const save = (u: User, work: string, point: number | null) =>
      u.client.rpc("save_review", { p_work_id: ids[work], p_review: { body: "時点", overall_score: 7, progress_point: point, status: "published" } });
    expect((await save(sora, "anime", 7)).error).toBeNull();
    expect((await save(sora, "movie", 3)).error).toBeNull();
    const { data } = await anon().from("reviews").select("work_id, progress_point").eq("user_id", sora.userId).in("work_id", [ids.anime, ids.movie]);
    const byWork = Object.fromEntries((data ?? []).map((r) => [r.work_id, r.progress_point]));
    expect(byWork[ids.anime]).toBe(7);
    expect(byWork[ids.movie]).toBeNull();

    // 途中時点のレビューを公開すると、ライブラリには「進行中」としてその時点まで記録される
    const { data: lib } = await sora.client.from("library_items").select("status, progress_current").eq("user_id", sora.userId).eq("work_id", ids.anime).single();
    expect(lib).toEqual({ status: "in_progress", progress_current: 7 });

    // 範囲外の値は拒否される
    expect((await save(sora, "anime", 0)).error?.code).toBe("23514");
  });

  it("重複作品の統合時に関係を統合先へ付け替え、重複・自己ループになるものは消す", async () => {
    await createWork(yuki, "dup", "anime", "メディアミックスTVアニメ（重複）");
    await createWork(yuki, "spin", "novel", "メディアミックス外伝小説");
    expect((await relate(yuki, "dup", "manga", "adaptation")).error).toBeNull(); // 統合先と同じ関係 → 消える
    expect((await relate(yuki, "dup", "anime", "related")).error).toBeNull(); // 統合先との関係 → 自己ループになるので消える
    expect((await relate(yuki, "spin", "dup", "spin_off")).error).toBeNull(); // → 統合先へ付け替え

    const merged = await demo.client.rpc("admin_merge_works", { p_source: ids.dup, p_target: ids.anime });
    expect(merged.error).toBeNull();
    delete ids.dup;

    const { data } = await anon().from("work_relations").select("from_work_id, to_work_id, type").or(`from_work_id.eq.${ids.anime},to_work_id.eq.${ids.anime}`);
    const rels = (data ?? []).map((r) => `${r.from_work_id}>${r.to_work_id}:${r.type}`).sort();
    expect(rels).toEqual(
      [`${ids.anime}>${ids.manga}:adaptation`, `${ids.movie}>${ids.anime}:sequel`, `${ids.spin}>${ids.anime}:spin_off`].sort(),
    );
  });
});
