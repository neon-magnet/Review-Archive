import "server-only";
import { createClient } from "@/lib/supabase/server";
import { PAGE_SIZE, type WorkSort, type WorkStatus } from "@/lib/constants";
import { sanitizeSearchQuery } from "@/lib/utils";
import type { Paginated, ProfileSummary, WorkCardData, WorkDetail, WorkWithStatsRow } from "./types";

const CARD_COLUMNS =
  "id, title, media_type, cover_url, release_date, status, rating_avg, review_count, library_count" as const;

export function toWorkCard(row: Partial<WorkWithStatsRow>): WorkCardData {
  return {
    id: row.id!,
    title: row.title ?? "",
    media_type: row.media_type ?? "",
    cover_url: row.cover_url ?? null,
    release_date: row.release_date ?? null,
    status: row.status ?? "unknown",
    rating_avg: row.rating_avg == null ? null : Number(row.rating_avg),
    review_count: row.review_count ?? 0,
    library_count: row.library_count ?? 0,
  };
}

export type WorkSearchParams = {
  q?: string;
  mediaType?: string;
  status?: WorkStatus;
  tag?: string;
  sort?: WorkSort;
  page?: number;
  pageSize?: number;
};

/** 作品検索（キーワード・ジャンル・状態・タグ・並び替え・ページング） */
export async function searchWorks(params: WorkSearchParams): Promise<Paginated<WorkCardData>> {
  const supabase = await createClient();
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? PAGE_SIZE;

  let query = supabase.from("works_with_stats").select(CARD_COLUMNS, { count: "exact" });

  const q = sanitizeSearchQuery(params.q ?? "").toLowerCase();
  if (q) {
    // 空白区切りの各語をすべて含む（AND 検索）
    for (const term of q.split(" ")) query = query.ilike("search_text", `%${term}%`);
  }
  if (params.mediaType) query = query.eq("media_type", params.mediaType);
  if (params.status) query = query.eq("status", params.status);
  if (params.tag) {
    const { data: tag } = await supabase.from("tags").select("id").ilike("name", sanitizeSearchQuery(params.tag)).maybeSingle();
    if (!tag) return { items: [], total: 0, page, pageSize };
    const { data: links } = await supabase.from("work_tags").select("work_id").eq("tag_id", tag.id).limit(1000);
    const ids = (links ?? []).map((l) => l.work_id);
    if (ids.length === 0) return { items: [], total: 0, page, pageSize };
    query = query.in("id", ids);
  }

  switch (params.sort ?? "newest") {
    case "release":
      query = query.order("release_date", { ascending: false, nullsFirst: false });
      break;
    case "rating":
      query = query.order("rating_avg", { ascending: false, nullsFirst: false }).order("review_count", { ascending: false });
      break;
    case "popular":
      query = query.order("library_count", { ascending: false }).order("review_count", { ascending: false });
      break;
    case "title":
      query = query.order("title", { ascending: true });
      break;
    default:
      query = query.order("created_at", { ascending: false });
  }
  query = query.order("id").range((page - 1) * pageSize, page * pageSize - 1);

  const { data, count, error } = await query;
  if (error) throw new Error(`作品の取得に失敗しました: ${error.message}`);
  return { items: (data ?? []).map(toWorkCard), total: count ?? 0, page, pageSize };
}

export async function getWorksByIds(ids: string[]): Promise<Map<string, WorkCardData>> {
  if (ids.length === 0) return new Map();
  const supabase = await createClient();
  const { data, error } = await supabase.from("works_with_stats").select(CARD_COLUMNS).in("id", ids);
  if (error) throw new Error(error.message);
  return new Map((data ?? []).map((w) => [w.id!, toWorkCard(w)]));
}

export async function getWorkDetail(id: string): Promise<WorkDetail | null> {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("works")
    .select(
      `*,
       work_creators(role, sort_order, creators(id, name)),
       work_tags(tags(id, name)),
       work_stats(review_count, rating_avg, library_count, favorite_count),
       creator:profiles!works_created_by_fkey(id, username, display_name, avatar_url)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`作品の取得に失敗しました: ${error.message}`);
  if (!data) return null;

  const { work_creators, work_tags, work_stats, creator, ...work } = data;
  return {
    ...work,
    creators: [...(work_creators ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .filter((wc) => wc.creators)
      .map((wc) => ({ id: wc.creators!.id, name: wc.creators!.name, role: wc.role })),
    tags: (work_tags ?? []).flatMap((wt) => (wt.tags ? [wt.tags] : [])).sort((a, b) => a.name.localeCompare(b.name, "ja")),
    stats: {
      review_count: work_stats?.review_count ?? 0,
      rating_avg: work_stats?.rating_avg == null ? null : Number(work_stats.rating_avg),
      library_count: work_stats?.library_count ?? 0,
      favorite_count: work_stats?.favorite_count ?? 0,
    },
    creator: (creator as ProfileSummary | null) ?? null,
  };
}

export async function getRatingDistribution(workId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_rating_distribution", { p_work_id: workId });
  if (error) throw new Error(error.message);
  return data ?? [];
}

/** 同じタグ・制作者を持つ関連作品 */
export async function getRelatedWorks(work: WorkDetail, limit = 6): Promise<WorkCardData[]> {
  const supabase = await createClient();
  const tagIds = work.tags.map((t) => t.id);
  const creatorIds = work.creators.map((c) => c.id);
  const scores = new Map<string, number>();

  if (creatorIds.length) {
    const { data } = await supabase.from("work_creators").select("work_id").in("creator_id", creatorIds).limit(200);
    for (const r of data ?? []) if (r.work_id !== work.id) scores.set(r.work_id, (scores.get(r.work_id) ?? 0) + 3);
  }
  if (tagIds.length) {
    const { data } = await supabase.from("work_tags").select("work_id").in("tag_id", tagIds).limit(500);
    for (const r of data ?? []) if (r.work_id !== work.id) scores.set(r.work_id, (scores.get(r.work_id) ?? 0) + 1);
  }
  const ids = [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id);
  const map = await getWorksByIds(ids);
  return ids.flatMap((id) => (map.has(id) ? [map.get(id)!] : []));
}

export async function getPopularTags(limit = 20) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_popular_tags", { p_limit: limit });
  return data ?? [];
}

export async function getLatestWorks(limit = 12): Promise<WorkCardData[]> {
  return (await searchWorks({ sort: "newest", pageSize: limit })).items;
}

export async function getTrendingWorks(limit = 12): Promise<WorkCardData[]> {
  return (await searchWorks({ sort: "popular", pageSize: limit })).items;
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
