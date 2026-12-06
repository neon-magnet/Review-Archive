export type MonthlyPoint = { month: string; count: number };

/** "YYYY-MM"（Asia/Tokyo 基準ではなく UTC 基準の暦月） */
export function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * 月別の件数を直近 n ヶ月分の連続した系列に変換する（データの無い月は 0）
 */
export function fillMonthlySeries(rows: MonthlyPoint[], months = 12, now: Date = new Date()): MonthlyPoint[] {
  const byMonth = new Map(rows.map((r) => [r.month, r.count]));
  const out: MonthlyPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = monthKey(d);
    out.push({ month: key, count: byMonth.get(key) ?? 0 });
  }
  return out;
}

/** 複数の月次系列を 1 つの配列にまとめる（Recharts 用） */
export function mergeMonthlySeries<K extends string>(
  series: Record<K, MonthlyPoint[]>,
  months = 12,
  now: Date = new Date(),
): Array<{ month: string; label: string } & Record<K, number>> {
  const keys = Object.keys(series) as K[];
  const filled = Object.fromEntries(keys.map((k) => [k, fillMonthlySeries(series[k], months, now)])) as Record<
    K,
    MonthlyPoint[]
  >;
  const base = fillMonthlySeries([], months, now);
  return base.map((p, idx) => {
    const row = { month: p.month, label: `${Number(p.month.slice(5))}月` } as { month: string; label: string } & Record<
      K,
      number
    >;
    for (const k of keys) {
      (row as Record<string, unknown>)[k] = filled[k][idx].count;
    }
    return row;
  });
}

/** 完了率（%）。分母 0 のときは 0 */
export function completionRate(completed: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((completed / total) * 1000) / 10;
}

/** 評価分布の最頻値（同数なら高い評価） */
export function modeRating(distribution: Array<{ rating: number; count: number }>): number | null {
  let best: { rating: number; count: number } | null = null;
  for (const d of distribution) {
    if (d.count <= 0) continue;
    if (!best || d.count > best.count || (d.count === best.count && d.rating > best.rating)) best = d;
  }
  return best?.rating ?? null;
}
