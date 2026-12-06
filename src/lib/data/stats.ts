import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { LibraryStatus } from "@/lib/constants";
import type { MonthlyPoint } from "@/lib/stats";
import type { WorkCardData } from "./types";
import { getWorksByIds } from "./works";

export type UserStats = {
  review_count: number;
  avg_rating: number | null;
  library_count: number;
  favorite_count: number;
  by_media_type: Array<{ media_type: string; total: number; completed: number; reviews: number }>;
  by_status: Partial<Record<LibraryStatus, number>>;
  rating_distribution: Array<{ rating: number; count: number }>;
  monthly_reviews: MonthlyPoint[];
  monthly_completed: MonthlyPoint[];
  top_tags: Array<{ name: string; count: number }>;
};

export async function getUserStats(userId: string): Promise<UserStats> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_user_stats", { p_user_id: userId });
  if (error) throw new Error(`統計の取得に失敗しました: ${error.message}`);
  const s = data as unknown as UserStats;
  return { ...s, avg_rating: s.avg_rating == null ? null : Number(s.avg_rating) };
}

export type RankingPeriod = "all" | "year" | "month" | "week";
export type RankingSort = "score" | "rating" | "popular";
export type RankingItem = { rank: number; work: WorkCardData; review_count: number; avg_rating: number; score: number };

export function periodStart(period: RankingPeriod, now: Date = new Date()): string | undefined {
  const days = { week: 7, month: 30, year: 365 } as const;
  if (period === "all") return undefined;
  return new Date(now.getTime() - days[period] * 86400_000).toISOString();
}

export async function getRankings(params: {
  mediaType?: string;
  period?: RankingPeriod;
  sort?: RankingSort;
  minReviews?: number;
  limit?: number;
}): Promise<RankingItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_rankings", {
    p_media_type: params.mediaType,
    p_since: periodStart(params.period ?? "all"),
    p_min_reviews: params.minReviews ?? 1,
    p_sort: params.sort ?? "score",
    p_limit: params.limit ?? 50,
  });
  if (error) throw new Error(`ランキングの取得に失敗しました: ${error.message}`);
  const rows = data ?? [];
  const works = await getWorksByIds(rows.map((r) => r.work_id));
  return rows.flatMap((r, i) => {
    const work = works.get(r.work_id);
    if (!work) return [];
    return [{ rank: i + 1, work, review_count: r.review_count, avg_rating: Number(r.avg_rating), score: Number(r.score) }];
  });
}
