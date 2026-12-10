import { describe, expect, it } from "vitest";
import { diffWorkSnapshots } from "@/lib/work-diff";
import { resolveWorkSort } from "@/lib/constants";

const base = {
  category: "manga",
  title: "作品",
  original_title: null,
  aliases: [],
  description: "説明",
  status: "ongoing",
  metadata: { volumes: 3 },
  creators: [{ name: "作者", role: "author" }],
  genres: ["SF"],
  tags: [],
};

describe("diffWorkSnapshots", () => {
  it("初版は値のある項目のみを返す", () => {
    const changes = diffWorkSnapshots(null, base);
    expect(changes.map((c) => c.label)).toEqual(["カテゴリ", "タイトル", "あらすじ・説明", "状態", "制作者", "ジャンル", "巻数"]);
    expect(changes.find((c) => c.label === "制作者")?.after).toBe("作者（著者・作者）");
  });

  it("変更された項目だけを前後の値付きで返す", () => {
    const changes = diffWorkSnapshots(base, { ...base, title: "作品 改", aliases: ["別名"], metadata: { volumes: 4, extra: "x" } });
    expect(changes).toEqual([
      { field: "title", label: "タイトル", before: "作品", after: "作品 改" },
      { field: "aliases", label: "別名", before: "", after: "別名" },
      { field: "metadata.extra", label: "extra", before: "", after: "x" },
      { field: "metadata.volumes", label: "巻数", before: "3", after: "4" },
    ]);
  });

  it("同じ内容なら差分なし", () => {
    expect(diffWorkSnapshots(base, structuredClone(base))).toEqual([]);
  });
});

describe("resolveWorkSort", () => {
  it("検索語があれば既定は関連度順", () => {
    expect(resolveWorkSort(undefined, "ネオン")).toBe("relevance");
    expect(resolveWorkSort(null, "")).toBe("popular");
  });
  it("検索語なしの関連度順は人気順にフォールバック", () => {
    expect(resolveWorkSort("relevance", null)).toBe("popular");
    expect(resolveWorkSort("rating", "x")).toBe("rating");
    expect(resolveWorkSort("bogus", null)).toBe("popular");
  });
});
