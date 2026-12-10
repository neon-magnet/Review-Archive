import { describe, expect, it } from "vitest";
import {
  completionRate,
  currentJstYear,
  fillMonthlySeries,
  jstParts,
  jstYearStart,
  modeScore,
  monthKey,
  statsPeriodMonths,
  statsPeriodStart,
} from "@/lib/stats";

describe("JST の日付処理", () => {
  it("UTC 15:00 以降は JST では翌日", () => {
    expect(jstParts(new Date("2026-12-31T14:59:59Z"))).toEqual({ year: 2026, month: 12, day: 31 });
    expect(jstParts(new Date("2026-12-31T15:00:00Z"))).toEqual({ year: 2027, month: 1, day: 1 });
    expect(monthKey(new Date("2026-01-31T15:00:00Z"))).toBe("2026-02");
    expect(currentJstYear(new Date("2026-12-31T15:30:00Z"))).toBe(2027);
  });
  it("年の始まりは JST の 1月1日 0:00（UTC 前年 12/31 15:00）", () => {
    expect(jstYearStart(2027).toISOString()).toBe("2026-12-31T15:00:00.000Z");
  });
});

describe("statsPeriodStart / statsPeriodMonths", () => {
  const now = new Date("2026-06-15T03:00:00Z");
  it("全期間は undefined", () => {
    expect(statsPeriodStart("all", now)).toBeUndefined();
  });
  it("今年は JST の 1/1 から", () => {
    expect(statsPeriodStart("year", now)).toBe("2025-12-31T15:00:00.000Z");
    expect(statsPeriodMonths("year", now)).toBe(6);
  });
  it("30 日前", () => {
    const from = new Date(statsPeriodStart("30d", now)!);
    expect(Math.round((now.getTime() - from.getTime()) / 86_400_000)).toBe(30);
  });
});

describe("fillMonthlySeries", () => {
  it("データのない月を 0 で埋めて古い順に並べる", () => {
    const now = new Date("2026-03-10T00:00:00Z");
    const series = fillMonthlySeries(
      [
        { month: "2026-03", reviews: 2, completed: 1 },
        { month: "2026-01", reviews: 5 },
        { month: "2025-01", reviews: 9 },
      ],
      4,
      now,
    );
    expect(series.map((s) => s.month)).toEqual(["2025-12", "2026-01", "2026-02", "2026-03"]);
    expect(series.map((s) => s.reviews)).toEqual([0, 5, 0, 2]);
    expect(series.map((s) => s.completed)).toEqual([0, 0, 0, 1]);
    expect(series[0].label).toBe("12月");
  });
});

describe("completionRate / modeScore", () => {
  it("完了率（分母 0 は 0）", () => {
    expect(completionRate(1, 3)).toBe(33.3);
    expect(completionRate(0, 0)).toBe(0);
  });
  it("最頻値（同数なら高い点数、0 件は除外）", () => {
    expect(modeScore([{ score: 7, count: 3 }, { score: 9, count: 3 }, { score: 2, count: 1 }])).toBe(9);
    expect(modeScore([{ score: 0, count: 2 }])).toBe(0);
    expect(modeScore([{ score: 5, count: 0 }])).toBeNull();
  });
});
