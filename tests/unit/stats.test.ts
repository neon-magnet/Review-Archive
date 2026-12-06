import { describe, expect, it } from "vitest";
import { completionRate, fillMonthlySeries, mergeMonthlySeries, modeRating } from "@/lib/stats";

const NOW = new Date(Date.UTC(2026, 11, 6)); // 2026-12-06

describe("fillMonthlySeries", () => {
  it("直近nヶ月の連続した系列を作り、欠けた月は0で埋める", () => {
    const series = fillMonthlySeries(
      [
        { month: "2026-12", count: 3 },
        { month: "2026-10", count: 1 },
        { month: "2025-01", count: 9 }, // 範囲外は無視
      ],
      3,
      NOW,
    );
    expect(series).toEqual([
      { month: "2026-10", count: 1 },
      { month: "2026-11", count: 0 },
      { month: "2026-12", count: 3 },
    ]);
  });
  it("年をまたぐ", () => {
    const series = fillMonthlySeries([], 13, NOW);
    expect(series[0].month).toBe("2025-12");
    expect(series).toHaveLength(13);
  });
});

describe("mergeMonthlySeries", () => {
  it("複数系列を月ごとの1行にまとめ、ラベルを付ける", () => {
    const rows = mergeMonthlySeries(
      { reviews: [{ month: "2026-12", count: 2 }], completed: [{ month: "2026-11", count: 5 }] },
      2,
      NOW,
    );
    expect(rows).toEqual([
      { month: "2026-11", label: "11月", reviews: 0, completed: 5 },
      { month: "2026-12", label: "12月", reviews: 2, completed: 0 },
    ]);
  });
});

describe("completionRate", () => {
  it("小数1桁のパーセントを返す", () => {
    expect(completionRate(1, 3)).toBe(33.3);
    expect(completionRate(0, 0)).toBe(0);
  });
});

describe("modeRating", () => {
  it("最頻値を返し、同数なら高い評価を優先する", () => {
    expect(
      modeRating([
        { rating: 6, count: 2 },
        { rating: 8, count: 2 },
        { rating: 3, count: 1 },
      ]),
    ).toBe(8);
    expect(modeRating([{ rating: 5, count: 0 }])).toBeNull();
  });
});
