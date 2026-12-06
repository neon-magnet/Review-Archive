import { describe, expect, it } from "vitest";
import { formatRating, starFills, toStars, weightedRating } from "@/lib/rating";

describe("toStars", () => {
  it("10段階を0.5刻みの5段階に変換する", () => {
    expect(toStars(10)).toBe(5);
    expect(toStars(7)).toBe(3.5);
    expect(toStars(1)).toBe(0.5);
  });
  it("平均値は最も近い0.5刻みに丸める", () => {
    expect(toStars(8.67)).toBe(4.5);
    expect(toStars(8.2)).toBe(4);
  });
  it("null・範囲外を安全に扱う", () => {
    expect(toStars(null)).toBe(0);
    expect(toStars(undefined)).toBe(0);
    expect(toStars(15)).toBe(5);
    expect(toStars(-3)).toBe(0);
  });
});

describe("formatRating", () => {
  it("5点満点・小数1桁で表示する", () => {
    expect(formatRating(8.67)).toBe("4.3");
    expect(formatRating(10)).toBe("5.0");
  });
  it("評価なしは — を返す", () => {
    expect(formatRating(null)).toBe("—");
  });
});

describe("starFills", () => {
  it("星の塗りを返す", () => {
    expect(starFills(7)).toEqual([1, 1, 1, 0.5, 0]);
    expect(starFills(10)).toEqual([1, 1, 1, 1, 1]);
    expect(starFills(null)).toEqual([0, 0, 0, 0, 0]);
  });
});

describe("weightedRating", () => {
  it("レビュー数が少ないほど全体平均に引き寄せられる", () => {
    const few = weightedRating(10, 1, 5, 6);
    const many = weightedRating(10, 100, 5, 6);
    expect(few).toBeCloseTo((1 / 6) * 10 + (5 / 6) * 6);
    expect(many).toBeGreaterThan(few);
    expect(many).toBeLessThan(10);
  });
  it("レビュー0件なら全体平均", () => {
    expect(weightedRating(0, 0, 3, 7)).toBe(7);
  });
});
