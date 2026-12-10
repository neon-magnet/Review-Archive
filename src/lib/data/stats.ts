import "server-only";
import { createClient } from "@/lib/supabase/server";

export type UserStats = {
  total_works: number;
  review_count: number;
  completed_count: number;
  avg_score: number | null;
  distribution: Array<{ score: number; count: number }>;
  by_category: Array<{ category: string; name: string; works: number; reviews: number; completed: number; avg_score: number | null }>;
  monthly: Array<{ month: string; reviews: number; completed: number }>;
  yearly: Array<{ year: number; reviews: number; completed: number; avg_score: number | null }>;
  aspects: Array<{ aspect: string; name: string; avg_score: number | null; count: number }>;
  top_category: { category: string; name: string; count: number } | null;
  top_work: { work_id: string; title: string; category: string; cover_image_url: string | null; score: number; review_id: string } | null;
};

/** 個人統計。非公開ユーザーなど閲覧できない場合は null */
export async function getUserStats(userId: string, from?: string): Promise<UserStats | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_user_stats", { p_user: userId, p_from: from });
  if (error) {
    if (error.code === "42501") return null;
    throw new Error(`統計の取得に失敗しました: ${error.message}`);
  }
  return data as unknown as UserStats;
}

export type YearWork = {
  work_id: string;
  title: string;
  category: string;
  cover_image_url: string | null;
  overall_score?: number;
  score?: number | null;
  review_id?: string;
  review_title?: string | null;
  published_at?: string;
  completed_at?: string;
};

export type UserYearSummary = {
  year: number;
  review_count: number;
  completed_count: number;
  avg_score: number | null;
  top10: YearWork[];
  best_by_category: YearWork[];
  reviewed: YearWork[];
  completed: YearWork[];
};

export async function getUserYearSummary(userId: string, year: number): Promise<UserYearSummary | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_user_year_summary", { p_user: userId, p_year: year });
  if (error) {
    if (error.code === "42501") return null;
    throw new Error(`年間ベストの取得に失敗しました: ${error.message}`);
  }
  return data as unknown as UserYearSummary;
}

export type CommunityStats = {
  users: number;
  works: number;
  reviews: number;
  library_items: number;
  avg_score: number | null;
  active_users: number;
  reviews_this_month: number;
  by_category: Array<{ category: string; name: string; works: number; reviews: number }>;
  distribution: Array<{ score: number; count: number }>;
};

export async function getCommunityStats(from?: string): Promise<CommunityStats> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_community_stats", { p_from: from });
  if (error) throw new Error(`統計の取得に失敗しました: ${error.message}`);
  return data as unknown as CommunityStats;
}
