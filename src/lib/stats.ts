import type { StatsPeriod } from "@/lib/constants";

export type MonthlyPoint = { month: string; reviews: number; completed: number };

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** JST の暦上の年・月・日 */
export function jstParts(date: Date): { year: number; month: number; day: number } {
  const d = new Date(date.getTime() + JST_OFFSET_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

/** "YYYY-MM"（JST 基準。DB の集計と同じ） */
export function monthKey(date: Date): string {
  const { year, month } = jstParts(date);
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function currentJstYear(now: Date = new Date()): number {
  return jstParts(now).year;
}

/** JST の暦年の開始時刻（UTC の Date） */
export function jstYearStart(year: number): Date {
  return new Date(Date.UTC(year, 0, 1) - JST_OFFSET_MS);
}

/** 統計の期間 → 開始時刻（ISO 文字列）。全期間は undefined */
export function statsPeriodStart(period: StatsPeriod, now: Date = new Date()): string | undefined {
  switch (period) {
    case "30d":
      return new Date(now.getTime() - 30 * 86400_000).toISOString();
    case "90d":
      return new Date(now.getTime() - 90 * 86400_000).toISOString();
    case "365d":
      return new Date(now.getTime() - 365 * 86400_000).toISOString();
    case "year":
      return jstYearStart(currentJstYear(now)).toISOString();
    default:
      return undefined;
  }
}

/** 期間の月数（月別グラフの表示範囲） */
export function statsPeriodMonths(period: StatsPeriod, now: Date = new Date()): number {
  switch (period) {
    case "30d":
      return 2;
    case "90d":
      return 4;
    case "year":
      return jstParts(now).month;
    default:
      return 12;
  }
}

/**
 * 月別の件数を直近 n ヶ月分の連続した系列に変換する（データの無い月は 0）
 */
export function fillMonthlySeries(
  rows: Array<Partial<MonthlyPoint> & { month: string }>,
  months = 12,
  now: Date = new Date(),
): Array<MonthlyPoint & { label: string }> {
  const byMonth = new Map(rows.map((r) => [r.month, r]));
  const { year, month } = jstParts(now);
  const out: Array<MonthlyPoint & { label: string }> = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(year, month - 1 - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const row = byMonth.get(key);
    out.push({
      month: key,
      label: `${d.getUTCMonth() + 1}月`,
      reviews: Number(row?.reviews ?? 0),
      completed: Number(row?.completed ?? 0),
    });
  }
  return out;
}

/** 完了率（%）。分母 0 のときは 0 */
export function completionRate(completed: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((completed / total) * 1000) / 10;
}

/** 点数分布の最頻値（同数なら高い点数） */
export function modeScore(distribution: Array<{ score: number; count: number }>): number | null {
  let best: { score: number; count: number } | null = null;
  for (const d of distribution) {
    if (d.count <= 0) continue;
    if (!best || d.count > best.count || (d.count === best.count && d.score > best.score)) best = d;
  }
  return best?.score ?? null;
}
