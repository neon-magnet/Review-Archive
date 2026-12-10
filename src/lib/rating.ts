/**
 * 評価は 0〜10 の整数（10 点満点）。
 * 項目別評価は未評価を null とし、0 点とは区別する。
 */
export const SCORE_MIN = 0;
export const SCORE_MAX = 10;

export const REVIEW_ASPECTS = [
  { code: "story", name: "ストーリー" },
  { code: "character", name: "キャラクター" },
  { code: "world", name: "世界観・設定" },
  { code: "visual", name: "演出・映像・作画" },
  { code: "sound", name: "音楽・サウンド" },
] as const;
export type AspectCode = (typeof REVIEW_ASPECTS)[number]["code"];

export function isValidScore(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= SCORE_MIN && value <= SCORE_MAX;
}

/** 表示用（平均は小数 1 桁、個別は整数）。評価が無ければ "—" */
export function formatScore(score: number | string | null | undefined, digits = 1): string {
  if (score == null || score === "") return "—";
  const n = Number(score);
  if (Number.isNaN(n)) return "—";
  return Number.isInteger(n) && digits === 0 ? String(n) : n.toFixed(digits);
}

/** スコアの色分け（Tailwind クラス） */
export function scoreTone(score: number | string | null | undefined): string {
  if (score == null) return "text-muted-foreground";
  const n = Number(score);
  if (n >= 8) return "text-emerald-400";
  if (n >= 6) return "text-sky-400";
  if (n >= 4) return "text-amber-400";
  return "text-rose-400";
}

/**
 * ベイズ平均（DB の get_rankings と同じ式）
 *   score = (v × R + m × C) / (v + m)
 *   v: レビュー数, R: 作品の平均, m: 事前レビュー数（重み）, C: 全体の平均
 */
export function bayesianAverage(avg: number, count: number, weight: number, globalMean: number): number {
  if (count <= 0) return globalMean;
  const m = Math.max(0, weight);
  return (count * avg + m * globalMean) / (count + m);
}

/** 項目別評価のうち評価済みのものだけの平均（未評価は 0 として扱わない） */
export function averageRatedAspects(scores: Partial<Record<string, number | null | undefined>>): number | null {
  const values = Object.values(scores).filter((v): v is number => isValidScore(v));
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export const SCORE_LABELS: Record<number, string> = {
  0: "評価できない",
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
