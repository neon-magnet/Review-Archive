import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export type UsageStats = {
  users: number;
  suspended_users: number;
  new_users_7d: number;
  works: number;
  sample_works: number;
  external_works: number;
  reviews: number;
  published_reviews: number;
  reviews_7d: number;
  comments: number;
  comments_7d: number;
  likes: number;
  library_items: number;
  open_reports: number;
  tags: number;
  daily: Array<{ date: string; reviews: number; users: number }> | null;
};

/** すべて is_admin() を DB 側で検証する RPC を経由する */
export async function getUsageStats(): Promise<UsageStats> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_usage_stats");
  if (error) throw new Error(`利用状況の取得に失敗しました: ${error.message}`);
  return data as unknown as UsageStats;
}

export async function adminListUsers(q: string | undefined, page: number, pageSize = 50) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_list_users", { p_q: q || undefined, p_limit: pageSize, p_offset: (page - 1) * pageSize });
  if (error) throw new Error(`ユーザー一覧の取得に失敗しました: ${error.message}`);
  return { items: data ?? [], total: Number(data?.[0]?.total_count ?? 0), page, pageSize };
}

export type ReportStatus = Database["public"]["Enums"]["report_status"];

export async function adminListReports(status: ReportStatus) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_list_reports", { p_status: status, p_limit: 100 });
  if (error) throw new Error(`通報一覧の取得に失敗しました: ${error.message}`);
  return data ?? [];
}

export async function adminListTags(q: string | undefined) {
  const supabase = await createClient();
  let query = supabase.from("tags").select("id, name, slug, created_at, work_tags(count), review_tags(count)").order("created_at", { ascending: false }).limit(200);
  if (q) query = query.ilike("name", `%${q.replace(/[%_\\]/g, "")}%`);
  const { data, error } = await query;
  if (error) throw new Error(`タグ一覧の取得に失敗しました: ${error.message}`);
  return (data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    slug: t.slug,
    created_at: t.created_at,
    works: (t.work_tags as unknown as Array<{ count: number }>)[0]?.count ?? 0,
    reviews: (t.review_tags as unknown as Array<{ count: number }>)[0]?.count ?? 0,
  }));
}

export async function adminDuplicateCandidates(limit = 30) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_duplicate_candidates", { p_limit: limit });
  if (error) throw new Error(`重複候補の取得に失敗しました: ${error.message}`);
  return data ?? [];
}

/** URL・ID の文字列から作品 ID（UUID）を取り出す */
export function extractWorkId(input: string | undefined): string | null {
  const m = input?.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  return m ? m[0].toLowerCase() : null;
}
