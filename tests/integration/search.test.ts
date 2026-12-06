/**
 * PGroonga による日本語全文検索（search_works）の統合テスト。
 * seed の作品データを使う。ローカル Supabase が無い場合はスキップする。
 */
import { describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const enabled = Boolean(url && key);

async function search(q: string, sort = "relevance") {
  const client = createClient<Database>(url!, key!, { auth: { persistSession: false } });
  const { data, error } = await client.rpc("search_works", { p_q: q, p_sort: sort, p_limit: 20 });
  if (error) throw error;
  return (data ?? []).map((r) => r.title);
}

describe.skipIf(!enabled)("日本語全文検索 (search_works)", () => {
  it("ひらがなでカタカナの作品名を検索できる", async () => {
    expect(await search("ろーぐ")).toContain("ネオン・ローグ");
  });

  it("半角カナ・全角英字を正規化して検索できる", async () => {
    expect(await search("ﾈｵﾝ")).toEqual(expect.arrayContaining(["ネオン・ローグ", "ネオン街のラーメン探偵"]));
    expect(await search("ＲＯＧＵＥ")).toContain("ネオン・ローグ");
  });

  it("空白区切りの複数語は AND 検索になる", async () => {
    const titles = await search("灯台 夏");
    expect(titles).toContain("最後の夏、灯台で");
    expect(titles).not.toContain("ネオン・ローグ");
  });

  it("英字のタイポも類似度で拾う", async () => {
    expect(await search("neon rouge")).toContain("ネオン・ローグ");
  });

  it("関連度順では語順どおりに一致する作品が先頭に来る", async () => {
    const titles = await search("図書館の司書");
    expect(titles[0]).toMatch(/^星降る図書館の司書/);
  });

  it("クエリ構文の記号を含んでもエラーにならない", async () => {
    await expect(search('foo(bar) OR "x" -y')).resolves.toEqual(expect.any(Array));
  });

  it("一致しない語では 0 件", async () => {
    expect(await search("存在しない作品名ぜったいにない")).toEqual([]);
  });
});
