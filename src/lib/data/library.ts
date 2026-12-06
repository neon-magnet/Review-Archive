import "server-only";
import { createClient } from "@/lib/supabase/server";
import { LIBRARY_STATUSES, PAGE_SIZE, type LibraryStatus } from "@/lib/constants";
import { toWorkCard } from "./works";
import {
  LIBRARY_COLUMNS,
  PROFILE_SUMMARY_COLUMNS,
  type ActivityItem,
  type LibraryItem,
  type LibraryItemWithWork,
  type Paginated,
  type WorkCardData,
} from "./types";

export const LIBRARY_SORTS = {
  updated: "更新日順",
  added: "登録日順",
  score: "自分の評価順",
  title: "タイトル順",
  release: "公開日順",
} as const;
export type LibrarySort = keyof typeof LIBRARY_SORTS;

const LIBRARY_SELECT = `${LIBRARY_COLUMNS},
  work:works!inner(id, title, category, cover_image_url, release_date, is_sample, status,
    stats:work_stats(score_avg, review_count, library_count))`;

/**
 * ライブラリ一覧。並び替え（自分の評価順など）とステータス別件数のため、
 * ユーザーの全件（上限 2000）を取得してからアプリ側でフィルタ・ページングする。
 */
export async function listLibrary(
  userId: string,
  opts: { status?: LibraryStatus; category?: string; sort?: LibrarySort; page?: number; pageSize?: number; isSelf?: boolean },
): Promise<Paginated<LibraryItemWithWork> & { counts: Record<LibraryStatus | "all", number> }> {
  const supabase = await createClient();
  const page = opts.page ?? 1;
  const pageSize = opts.pageSize ?? PAGE_SIZE;

  const [{ data, error }, { data: reviews }, { data: favorites }, notes] = await Promise.all([
    supabase.from("library_items").select(LIBRARY_SELECT).eq("user_id", userId).limit(2000),
    supabase.from("reviews").select("work_id, overall_score").eq("user_id", userId).neq("status", "draft").limit(5000),
    supabase.from("favorites").select("work_id").eq("user_id", userId).limit(5000),
    opts.isSelf ? supabase.rpc("my_library_notes", {}).then((r) => r.data ?? []) : Promise.resolve([]),
  ]);
  if (error) throw new Error(`ライブラリの取得に失敗しました: ${error.message}`);

  const scores = new Map((reviews ?? []).map((r) => [r.work_id, r.overall_score]));
  const favs = new Set((favorites ?? []).map((f) => f.work_id));
  const noteMap = new Map(notes.map((n) => [n.work_id, n.personal_note]));

  const all: LibraryItemWithWork[] = (data ?? []).map(({ work, ...item }) => ({
    ...(item as LibraryItem),
    work: {
      ...toWorkCard({ ...work, ...work.stats, review_count: work.stats?.review_count ?? 0 }),
      status: work.status,
    },
    my_score: scores.get(item.work_id) ?? null,
    is_favorite: favs.has(item.work_id),
    personal_note: noteMap.get(item.work_id) ?? null,
  }));

  const inCategory = opts.category ? all.filter((i) => i.work.category === opts.category) : all;
  const counts = Object.fromEntries([
    ["all", inCategory.length],
    ...LIBRARY_STATUSES.map((s) => [s, inCategory.filter((i) => i.status === s).length]),
  ]) as Record<LibraryStatus | "all", number>;

  const filtered = opts.status ? inCategory.filter((i) => i.status === opts.status) : inCategory;
  const sorted = [...filtered].sort((a, b) => {
    switch (opts.sort ?? "updated") {
      case "added":
        return b.created_at.localeCompare(a.created_at);
      case "score":
        return (b.my_score ?? -1) - (a.my_score ?? -1) || b.updated_at.localeCompare(a.updated_at);
      case "title":
        return a.work.title.localeCompare(b.work.title, "ja");
      case "release":
        return (b.work.release_date ?? "").localeCompare(a.work.release_date ?? "");
      default:
        return b.updated_at.localeCompare(a.updated_at);
    }
  });

  return {
    items: sorted.slice((page - 1) * pageSize, page * pageSize),
    total: sorted.length,
    page,
    pageSize,
    counts,
  };
}

export async function getLibraryItem(userId: string, workId: string) {
  const supabase = await createClient();
  const [{ data: item }, { data: fav }, { data: notes }] = await Promise.all([
    supabase.from("library_items").select(LIBRARY_COLUMNS).eq("user_id", userId).eq("work_id", workId).maybeSingle(),
    supabase.from("favorites").select("work_id").eq("user_id", userId).eq("work_id", workId).maybeSingle(),
    supabase.rpc("my_library_notes", { p_work_ids: [workId] }),
  ]);
  return {
    item: item as LibraryItem | null,
    isFavorite: Boolean(fav),
    note: notes?.[0]?.personal_note ?? null,
  };
}

export async function listFavorites(userId: string, limit = 12): Promise<WorkCardData[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("favorites")
    .select(`created_at, work:works!inner(id, title, category, cover_image_url, release_date, is_sample,
             stats:work_stats(score_avg, review_count, library_count))`)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map(({ work }) =>
    toWorkCard({ ...work, ...work.stats, review_count: work.stats?.review_count ?? 0 }),
  );
}

/** アクティビティ（ライブラリの登録・ステータス変更・進捗）。フィード・作品ページ・プロフィールで使用 */
export async function listActivity(opts: {
  userIds?: string[];
  workId?: string;
  limit?: number;
  excludeUserIds?: string[];
}): Promise<ActivityItem[]> {
  const supabase = await createClient();
  let query = supabase
    .from("activity_logs")
    .select(`id, type, from_status, to_status, progress, created_at,
             user:profiles!activity_logs_user_id_fkey(${PROFILE_SUMMARY_COLUMNS}),
             work:works!inner(id, title, category, cover_image_url)`)
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 20);
  if (opts.userIds) {
    if (opts.userIds.length === 0) return [];
    query = query.in("user_id", opts.userIds);
  }
  if (opts.workId) query = query.eq("work_id", opts.workId);
  if (opts.excludeUserIds && opts.excludeUserIds.length > 0) {
    query = query.not("user_id", "in", `(${opts.excludeUserIds.join(",")})`);
  }
  const { data, error } = await query;
  if (error) throw new Error(`アクティビティの取得に失敗しました: ${error.message}`);
  return (data ?? []).filter((a) => a.user && a.work) as ActivityItem[];
}
