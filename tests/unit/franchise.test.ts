import { describe, expect, it } from "vitest";
import { describeRelation, relationLabelFor, sortFranchiseWorks, summarizeComparison, type RatingComparison } from "@/lib/franchise";

const anime = "anime-1";
const manga = "manga-1";
const adaptation = { from_work_id: anime, to_work_id: manga, type: "adaptation" as const };

describe("relationLabelFor", () => {
  it("メディア化: アニメから見た漫画は「原作」、漫画から見たアニメは「アニメ化」", () => {
    expect(relationLabelFor(adaptation, anime, "manga")).toBe("原作");
    expect(relationLabelFor(adaptation, manga, "anime")).toBe("アニメ化");
    expect(relationLabelFor(adaptation, manga, "game")).toBe("ゲーム化");
    expect(relationLabelFor(adaptation, manga, "unknown")).toBe("メディア化");
  });

  it("続編・スピンオフ・リメイクは向きで呼び名が変わる", () => {
    const sequel = { from_work_id: "movie", to_work_id: anime, type: "sequel" as const };
    expect(relationLabelFor(sequel, anime)).toBe("続編");
    expect(relationLabelFor(sequel, "movie")).toBe("前作");
    expect(relationLabelFor({ ...sequel, type: "spin_off" }, anime)).toBe("スピンオフ");
    expect(relationLabelFor({ ...sequel, type: "spin_off" }, "movie")).toBe("本編");
    expect(relationLabelFor({ ...sequel, type: "remake" }, anime)).toBe("リメイク");
    expect(relationLabelFor({ ...sequel, type: "remake" }, "movie")).toBe("オリジナル版");
    expect(relationLabelFor({ ...sequel, type: "related" }, anime)).toBe("関連作品");
  });
});

describe("describeRelation", () => {
  it("1 文で関係を説明する", () => {
    expect(describeRelation("adaptation", "A（アニメ）", "A", "anime")).toBe("「A（アニメ）」は「A」のアニメ化");
    expect(describeRelation("sequel", "劇場版", "TV")).toBe("「劇場版」は「TV」の続編");
  });
});

describe("summarizeComparison", () => {
  const base: RatingComparison = {
    relation_id: "r",
    from_work_id: anime,
    to_work_id: manga,
    both_count: 5,
    both_from_avg: 6,
    both_to_avg: 8.2,
    from_only_count: 0,
    from_only_avg: null,
    to_only_count: 0,
    to_only_avg: null,
  };
  it("差が 0.5 点以上なら高い方を示す", () => {
    expect(summarizeComparison(base, "アニメ", "原作")).toBe("両方を評価した5人は「原作」を平均 2.2 点高く評価しています");
    expect(summarizeComparison({ ...base, both_from_avg: 9 }, "アニメ", "原作")).toBe("両方を評価した5人は「アニメ」を平均 0.8 点高く評価しています");
  });
  it("差が小さければ同程度、人数が少なければ参考値と明記する", () => {
    expect(summarizeComparison({ ...base, both_to_avg: 6.3 }, "アニメ", "原作")).toBe("両方を評価した5人の平均はほぼ同じです");
    expect(summarizeComparison({ ...base, both_count: 2 }, "アニメ", "原作")).toContain("（2人のみのため参考値）");
    expect(summarizeComparison({ ...base, both_count: 0, both_from_avg: null, both_to_avg: null }, "アニメ", "原作")).toBe("両方を評価したユーザーはまだいません");
  });
});

describe("sortFranchiseWorks", () => {
  it("起点からの距離 → カテゴリ → 公開日の順に並べる", () => {
    const works = [
      { id: "g", depth: 2, category: "game", release_date: "2020-01-01" },
      { id: "m2", depth: 1, category: "movie", release_date: "2024-01-01" },
      { id: "a", depth: 1, category: "anime", release_date: "2023-01-01" },
      { id: "m1", depth: 1, category: "movie", release_date: null },
      { id: "s", depth: 0, category: "manga", release_date: null },
    ];
    expect(sortFranchiseWorks(works, ["manga", "anime", "movie", "game", "novel"]).map((w) => w.id)).toEqual(["s", "a", "m2", "m1", "g"]);
  });
});
