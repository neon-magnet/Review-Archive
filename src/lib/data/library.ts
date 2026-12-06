import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { LibraryStatus } from "@/lib/constants";
import type { LibraryEntryWithWork, Paginated } from "./types";
import { toWorkCard } from "./works";

export type LibrarySort = "updated" | "title" | "rating" | "release";

export async function listLibrary(params: {
  userId: string;
  status?: LibraryStatus;
  mediaType?: string;
  favorites?: boolean;
  sort?: LibrarySort;
  page?: number;
  pageSize?: number;
}): Promise<Paginated<LibraryEntryWithWork>> {
  const supabase = await createClient();
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 48;

  let query = supabase
    .from("library_entries")
    .select(
      `*, work:works_with_stats!inner(id, title, media_type, cover_url, release_date, status, rating_avg, review_count, library_count)`,
      { count: "exact" },
    )
    .eq("user_id", params.userId);

  if (params.status) query = query.eq("status", params.status);
  if (params.favorites) query = query.eq("is_favorite", true);
  if (params.mediaType) query = query.eq("work.media_type", params.mediaType);

  switch (params.sort ?? "updated") {
    case "title":
      query = query.order("title", { referencedTable: "work", ascending: true });
      break;
    case "release":
      query = query.order("release_date", { referencedTable: "work", ascending: false, nullsFirst: false });
      break;
    default:
      query = query.order("updated_at", { ascending: false });
  }
  query = query.range((page - 1) * pageSize, page * pageSize - 1);

  const { data, count, error } = await query;
  if (error) throw new Error(`ライブラリの取得に失敗しました: ${error.message}`);

  let items = (data ?? []).map(({ work, ...entry }) => ({ ...entry, work: toWorkCard(work) }));
  // 参照テーブルの並び替えは親行の順序には反映されないため、ここで並べ直す
  if (params.sort === "title") items = items.sort((a, b) => a.work.title.localeCompare(b.work.title, "ja"));
  if (params.sort === "release")
    items = items.sort((a, b) => (b.work.release_date ?? "").localeCompare(a.work.release_date ?? ""));
  return { items, total: count ?? 0, page, pageSize };
}

export async function getLibraryCounts(userId: string): Promise<Record<LibraryStatus | "all" | "favorites", number>> {
  const supabase = await createClient();
  const { data } = await supabase.from("library_entries").select("status, is_favorite").eq("user_id", userId).limit(10000);
  const counts = { all: 0, favorites: 0, planned: 0, in_progress: 0, completed: 0, on_hold: 0, dropped: 0 };
  for (const row of data ?? []) {
    counts.all++;
    counts[row.status]++;
    if (row.is_favorite) counts.favorites++;
  }
  return counts;
}

export async function getLibraryEntry(userId: string, workId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("library_entries").select("*").eq("user_id", userId).eq("work_id", workId).maybeSingle();
  return data;
}

/** 自分の評価をライブラリ表示に重ねるためのマップ */
export async function getMyRatings(userId: string, workIds: string[]): Promise<Map<string, number>> {
  if (workIds.length === 0) return new Map();
  const supabase = await createClient();
  const { data } = await supabase.from("reviews").select("work_id, rating").eq("user_id", userId).in("work_id", workIds);
  return new Map((data ?? []).map((r) => [r.work_id, r.rating]));
}
