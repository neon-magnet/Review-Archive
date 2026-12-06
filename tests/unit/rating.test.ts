import { describe, expect, it } from "vitest";
import { averageRatedAspects, bayesianAverage, formatScore, isValidScore, SCORE_LABELS, scoreTone } from "@/lib/rating";

describe("isValidScore", () => {
  it("0〜10 の整数のみ有効", () => {
    for (let i = 0; i <= 10; i++) expect(isValidScore(i)).toBe(true);
    expect(isValidScore(-1)).toBe(false);
    expect(isValidScore(11)).toBe(false);
    expect(isValidScore(7.5)).toBe(false);
    expect(isValidScore("7")).toBe(false);
    expect(isValidScore(null)).toBe(false);
  });
});

describe("formatScore", () => {
  it("未評価は — で、0 点とは区別する", () => {
    expect(formatScore(null)).toBe("—");
    expect(formatScore(undefined)).toBe("—");
    expect(formatScore(0, 0)).toBe("0");
    expect(formatScore(0)).toBe("0.0");
  });
  it("平均は小数 1 桁、文字列（numeric）も受け付ける", () => {
    expect(formatScore(7.456)).toBe("7.5");
    expect(formatScore("8.25")).toBe("8.3");
    expect(formatScore(9, 0)).toBe("9");
    expect(formatScore("abc")).toBe("—");
  });
});

describe("bayesianAverage", () => {
  it("レビューが少ないほど全体平均に近づく", () => {
    const mean = 6;
    const few = bayesianAverage(10, 1, 5, mean);
    const many = bayesianAverage(10, 100, 5, mean);
    expect(few).toBeCloseTo((1 * 10 + 5 * 6) / 6);
    expect(many).toBeGreaterThan(few);
    expect(many).toBeLessThan(10);
  });
  it("重み 0 なら単純平均、件数 0 なら全体平均", () => {
    expect(bayesianAverage(8, 3, 0, 5)).toBe(8);
    expect(bayesianAverage(8, 0, 5, 5)).toBe(5);
  });
  it("件数の多い 8.5 点は件数の少ない 10 点より上位になりうる", () => {
    expect(bayesianAverage(8.5, 50, 5, 6.5)).toBeGreaterThan(bayesianAverage(10, 2, 5, 6.5));
  });
});

describe("averageRatedAspects", () => {
  it("未評価（null）は平均に含めず、0 点は含める", () => {
    expect(averageRatedAspects({ story: 8, character: null, world: 0 })).toBe(4);
    expect(averageRatedAspects({ story: null })).toBeNull();
    expect(averageRatedAspects({})).toBeNull();
  });
});

describe("scoreTone / SCORE_LABELS", () => {
  it("点数帯で色が変わる", () => {
    expect(scoreTone(9)).toContain("emerald");
    expect(scoreTone(6)).toContain("sky");
    expect(scoreTone(4)).toContain("amber");
    expect(scoreTone(1)).toContain("rose");
    expect(scoreTone(null)).toContain("muted");
  });
  it("0〜10 すべてにラベルがある", () => {
    for (let i = 0; i <= 10; i++) expect(SCORE_LABELS[i]).toBeTruthy();
  });
});
