/**
 * 評価は DB 上 1〜10 の整数で保持し、UI では 0.5 刻みの星 5 つで表示する。
 */
export const RATING_MIN = 1;
export const RATING_MAX = 10;

/** 10 段階 → 5 段階（0.5 刻み） */
export function toStars(rating10: number | null | undefined): number {
  if (rating10 == null || Number.isNaN(rating10)) return 0;
  const clamped = Math.min(RATING_MAX, Math.max(0, rating10));
  return Math.round(clamped) / 2;
}

/** 星の表示用（"4.5"）。評価が無ければ "—" */
export function formatRating(rating10: number | null | undefined): string {
  if (rating10 == null || Number.isNaN(Number(rating10))) return "—";
  return (Number(rating10) / 2).toFixed(1);
}

/** 星 1 つ分の塗り状態: 1 = 全, 0.5 = 半分, 0 = 空 */
export function starFills(rating10: number | null | undefined): Array<0 | 0.5 | 1> {
  const stars = toStars(rating10);
  return Array.from({ length: 5 }, (_, i) => {
    const remaining = stars - i;
    if (remaining >= 1) return 1;
    if (remaining >= 0.5) return 0.5;
    return 0;
  });
}

/**
 * ベイズ平均（DB の get_rankings と同じ式）
 * score = v/(v+m) * R + m/(v+m) * C
 */
export function weightedRating(avg: number, count: number, minReviews: number, globalMean: number): number {
  const m = Math.max(1, minReviews);
  if (count <= 0) return globalMean;
  return (count / (count + m)) * avg + (m / (count + m)) * globalMean;
}

export const RATING_LABELS: Record<number, string> = {
  1: "最悪",
  2: "ひどい",
  3: "微妙",
  4: "いまいち",
  5: "普通",
  6: "まあまあ",
  7: "良い",
  8: "とても良い",
  9: "素晴らしい",
  10: "最高傑作",
};
