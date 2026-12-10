import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_CATEGORIES, PAGE_SIZE, type CategoryInfo, type RankingKind, type RankingPeriod, type WorkSort } from "@/lib/constants";
import { sanitizeSearchQuery } from "@/lib/utils";
import type { WorkSnapshot } from "@/lib/work-diff";
import { PROFILE_SUMMARY_COLUMNS, type Genre, type ProfileSummary, type Paginated, type WorkCardData, type WorkDetail } from "./types";

export type WorkSearchParams = {
  q?: string;
  category?: string;
  genre?: string;
  tag?: string;
  creator?: string;
  year?: number;
  sort?: WorkSort;
  page?: number;
  pageSize?: number;
};

type CardRow = {
  id: string;
  title: string;
  category: string;
  cover_image_url: string | null;
  release_date: string | null;
  is_sample: boolean;
  score_avg?: number | string | null;
  avg_score?: number | string | null;
  review_count: number | null;
  library_count?: number | null;
};

export function toWorkCard(row: CardRow): WorkCardData {
  const score = row.score_avg ?? row.avg_score;
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    cover_image_url: row.cover_image_url,
    release_date: row.release_date,
    is_sample: row.is_sample,
    score_avg: score == null ? null : Number(score),
    review_count: row.review_count ?? 0,
    library_count: row.library_count ?? 0,
  };
}

/** 作品検索（タイトル・別名・ジャンル・タグ・制作者・公開年 / 人気・評価・新しい順） */
export async function searchWorks(params: WorkSearchParams): Promise<Paginated<WorkCardData>> {
  const supabase = await createClient();
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? PAGE_SIZE;
  const q = sanitizeSearchQuery(params.q ?? "");
  const creator = sanitizeSearchQuery(params.creator ?? "");

  const { data, error } = await supabase.rpc("search_works", {
    p_q: q || undefined,
    p_category: params.category || undefined,
    p_genre: params.genre || undefined,
    p_tag: params.tag ? sanitizeSearchQuery(params.tag) : undefined,
    p_creator: creator || undefined,
    p_year: params.year || undefined,
    p_sort: params.sort ?? "popular",
    p_limit: pageSize,
    p_offset: (page - 1) * pageSize,
  });
  if (error) throw new Error(`作品の検索に失敗しました: ${error.message}`);
  const rows = data ?? [];
  return { items: rows.map(toWorkCard), total: rows[0]?.total_count ?? 0, page, pageSize };
}

export type RankingRow = WorkCardData & {
  rank: number;
  weighted_score: number | null;
  activity: number;
  previous_activity: number;
};

export async function getRankings(params: {
  kind: RankingKind | "most_reviewed";
  period?: RankingPeriod;
  category?: string;
  year?: number;
  limit?: number;
}): Promise<RankingRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_rankings", {
    p_kind: params.kind,
    p_period: params.period ?? "all",
    p_category: params.category || undefined,
    p_year: params.year || undefined,
    p_limit: params.limit ?? 20,
  });
  if (error) throw new Error(`ランキングの取得に失敗しました: ${error.message}`);
  return (data ?? []).map((r) => ({
    ...toWorkCard({ ...r, id: r.work_id }),
    rank: Number(r.rank),
    weighted_score: r.weighted_score == null ? null : Number(r.weighted_score),
    activity: r.activity,
    previous_activity: r.previous_activity,
  }));
}

export const getRankingSettings = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.from("ranking_settings").select("*").eq("id", 1).maybeSingle();
  return (
    data ?? {
      id: 1, min_reviews: 3, high_rated_min_reviews: 5, bayes_weight: 5, trending_days: 7, new_release_days: 365,
      updated_at: new Date().toISOString(), updated_by: null,
    }
  );
});

const WORK_DETAIL_SELECT = `*,
  work_creators(role, sort_order, creator:creators(id, name)),
  work_genres(genre:genres(id, name, slug)),
  work_tags(tag:tags(id, name, slug)),
  stats:work_stats(review_count, score_avg, library_count, completed_count, favorite_count),
  creator:profiles!works_created_by_fkey(${PROFILE_SUMMARY_COLUMNS})`;

export const getWork = cache(async (id: string): Promise<WorkDetail | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("works").select(WORK_DETAIL_SELECT).eq("id", id).maybeSingle();
  if (error) throw new Error(`作品の取得に失敗しました: ${error.message}`);
  if (!data) return null;

  const { work_creators, work_genres, work_tags, stats, creator, ...work } = data;
  return {
    ...work,
    creators: (work_creators ?? [])
      .sort((a, b) => a.sort_order - b.sort_order)
      .filter((wc) => wc.creator)
      .map((wc) => ({ id: wc.creator!.id, name: wc.creator!.name, role: wc.role })),
    genres: (work_genres ?? []).flatMap((g) => (g.genre ? [g.genre] : [])),
    tags: (work_tags ?? []).flatMap((t) => (t.tag ? [t.tag] : [])),
    stats: {
      review_count: stats?.review_count ?? 0,
      score_avg: stats?.score_avg == null ? null : Number(stats.score_avg),
      library_count: stats?.library_count ?? 0,
      completed_count: stats?.completed_count ?? 0,
      favorite_count: stats?.favorite_count ?? 0,
    },
    creator: creator ?? null,
  };
});

/** 作品ページの「項目別評価の平均」（公開レビューのうち評価された項目のみ） */
export async function getWorkAspectAverages(workId: string): Promise<Array<{ aspect: string; avg: number; count: number }>> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("review_scores")
    .select("aspect, score, review:reviews!inner(work_id, status)")
    .eq("review.work_id", workId)
    .eq("review.status", "published")
    .limit(5000);
  const acc = new Map<string, { sum: number; count: number }>();
  for (const row of data ?? []) {
    const cur = acc.get(row.aspect) ?? { sum: 0, count: 0 };
    cur.sum += row.score;
    cur.count += 1;
    acc.set(row.aspect, cur);
  }
  return [...acc.entries()].map(([aspect, v]) => ({ aspect, avg: v.sum / v.count, count: v.count }));
}

/** 公開レビューの点数分布（0〜10） */
export async function getWorkScoreDistribution(workId: string): Promise<Array<{ score: number; count: number }>> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("reviews")
    .select("overall_score")
    .eq("work_id", workId)
    .eq("status", "published")
    .limit(10000);
  const counts = Array.from({ length: 11 }, (_, score) => ({ score, count: 0 }));
  for (const r of data ?? []) if (r.overall_score != null) counts[r.overall_score].count++;
  return counts;
}

export async function getRelatedWorks(work: WorkDetail, limit = 6): Promise<WorkCardData[]> {
  const genre = work.genres[0]?.slug;
  const { items } = await searchWorks({ category: work.category, genre, sort: "popular", pageSize: limit + 1 });
  return items.filter((w) => w.id !== work.id).slice(0, limit);
}

export const listCategories = cache(async (): Promise<CategoryInfo[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("categories")
    .select("code, name, name_en, progress_unit, status_labels")
    .eq("is_active", true)
    .order("sort_order");
  if (!data || data.length === 0) return [...DEFAULT_CATEGORIES];
  return data.map((c) => ({ ...c, status_labels: (c.status_labels ?? {}) as CategoryInfo["status_labels"] }));
});

export const listGenres = cache(async (): Promise<Genre[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("genres").select("*").order("sort_order");
  return data ?? [];
});

export async function listPopularTags(limit = 30): Promise<Array<{ name: string; slug: string; count: number }>> {
  const supabase = await createClient();
  const { data } = await supabase.from("work_tags").select("tag:tags(name, slug)").limit(2000);
  const counts = new Map<string, { name: string; slug: string; count: number }>();
  for (const row of data ?? []) {
    if (!row.tag) continue;
    const cur = counts.get(row.tag.slug) ?? { ...row.tag, count: 0 };
    cur.count++;
    counts.set(row.tag.slug, cur);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, limit);
}

/** 重複登録の候補（タイトルの類似度） */
export async function findSimilarWorks(title: string, category?: string) {
  const q = title.trim();
  if (q.length < 2) return [];
  const supabase = await createClient();
  const { data } = await supabase.rpc("find_similar_works", { p_title: q, p_category: category || undefined, p_limit: 5 });
  return data ?? [];
}

/** 外部 API の ID で既存作品を探す */
export async function findWorksByExternalIds(source: string, ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const supabase = await createClient();
  const { data } = await supabase.from("works").select("id, external_id").eq("external_source", source).in("external_id", ids);
  return new Map((data ?? []).map((w) => [w.external_id!, w.id]));
}

/** トップページ「ジャンル別」用: カテゴリごとの人気作品 */
export async function getPopularByCategory(categories: CategoryInfo[], perCategory = 6) {
  return Promise.all(
    categories.map(async (c) => ({
      category: c,
      works: (await searchWorks({ category: c.code, sort: "popular", pageSize: perCategory })).items,
    })),
  );
}

export type WorkRevision = {
  id: string;
  action: "create" | "update" | "merge" | "restore";
  note: string | null;
  created_at: string;
  snapshot: WorkSnapshot;
  editor: ProfileSummary | null;
};

/** 作品の編集履歴（新しい順） */
export async function getWorkRevisions(workId: string, limit = 50): Promise<WorkRevision[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("work_revisions")
    .select(`id, action, note, created_at, snapshot, editor:profiles!work_revisions_editor_id_fkey(${PROFILE_SUMMARY_COLUMNS})`)
    .eq("work_id", workId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`編集履歴の取得に失敗しました: ${error.message}`);
  return (data ?? []).map((r) => ({
    id: r.id,
    action: r.action as WorkRevision["action"],
    note: r.note,
    created_at: r.created_at,
    snapshot: (r.snapshot ?? {}) as WorkSnapshot,
    editor: r.editor ?? null,
  }));
}

/** 統合された作品の旧 ID → 統合先 ID */
export async function getWorkRedirect(id: string): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("work_redirects").select("target_id").eq("source_id", id).maybeSingle();
  return data?.target_id ?? null;
}

/** 統合先に転送されている旧作品（作品ページ・管理画面で表示） */
export async function listWorkRedirects(params: { targetId?: string; limit?: number } = {}) {
  const supabase = await createClient();
  let query = supabase
    .from("work_redirects")
    .select("source_id, source_title, merged_at, target:works!work_redirects_target_id_fkey(id, title, category)")
    .order("merged_at", { ascending: false })
    .limit(params.limit ?? 20);
  if (params.targetId) query = query.eq("target_id", params.targetId);
  const { data, error } = await query;
  if (error) throw new Error(`統合履歴の取得に失敗しました: ${error.message}`);
  return data ?? [];
}
