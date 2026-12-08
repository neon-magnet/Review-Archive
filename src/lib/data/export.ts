import "server-only";
import { createClient } from "@/lib/supabase/server";
import { LIBRARY_COLUMNS, PROFILE_COLUMNS } from "./types";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** PostgREST の 1 回あたりの上限（既定 1000 行）を超えても全件取得する */
async function fetchAll<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const pageSize = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await query(from, from + pageSize - 1);
    if (error) throw new Error(`エクスポート用データの取得に失敗しました: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) return rows;
  }
}

function reviewsQuery(supabase: Supabase, userId: string) {
  return (from: number, to: number) =>
    supabase
      .from("reviews")
      .select(
        "id, title, body, overall_score, is_spoiler, progress_point, status, like_count, comment_count, published_at, created_at, updated_at, work:works(id, title, category), review_scores(aspect, score), review_tags(tag:tags(name))",
      )
      .eq("user_id", userId)
      .order("created_at")
      .range(from, to);
}

function libraryQuery(supabase: Supabase, userId: string) {
  return (from: number, to: number) =>
    supabase.from("library_items").select(`${LIBRARY_COLUMNS}, work:works(id, title, category)`).eq("user_id", userId).order("created_at").range(from, to);
}

export async function getMyReviewsForExport(userId: string) {
  const supabase = await createClient();
  const rows = await fetchAll(reviewsQuery(supabase, userId));
  return rows.map(({ review_scores, review_tags, ...r }) => ({
    ...r,
    scores: Object.fromEntries(review_scores.map((s) => [s.aspect, s.score])),
    tags: review_tags.flatMap((t) => (t.tag ? [t.tag.name] : [])),
  }));
}

export async function getMyLibraryForExport(userId: string) {
  const supabase = await createClient();
  const [items, notes] = await Promise.all([fetchAll(libraryQuery(supabase, userId)), supabase.rpc("my_library_notes", {})]);
  const noteByWork = new Map((notes.data ?? []).map((n) => [n.work_id, n.personal_note]));
  return items.map((item) => ({ ...item, personal_note: noteByWork.get(item.work_id) ?? null }));
}

/**
 * 本人のデータ一式（本人のセッションで RLS の範囲内で取得する。他人の非公開データは含まれない）。
 * パスワードやメール以外の認証情報は含めない。
 */
export async function getMyDataExport(userId: string, email: string | null) {
  const supabase = await createClient();
  const [profile, details, reviews, library, favorites, comments, likes, following, followers, blocks, mutes, activity] = await Promise.all([
    supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", userId).single(),
    supabase.rpc("get_profile_details", { p_id: userId }),
    getMyReviewsForExport(userId),
    getMyLibraryForExport(userId),
    fetchAll((f, t) => supabase.from("favorites").select("created_at, work:works(id, title, category)").eq("user_id", userId).order("created_at").range(f, t)),
    fetchAll((f, t) => supabase.from("comments").select("id, review_id, parent_id, body, created_at, updated_at").eq("user_id", userId).order("created_at").range(f, t)),
    fetchAll((f, t) => supabase.from("review_likes").select("review_id, created_at").eq("user_id", userId).order("created_at").range(f, t)),
    fetchAll((f, t) =>
      supabase.from("follows").select("created_at, user:profiles!follows_following_id_fkey(username)").eq("follower_id", userId).order("created_at").range(f, t),
    ),
    fetchAll((f, t) =>
      supabase.from("follows").select("created_at, user:profiles!follows_follower_id_fkey(username)").eq("following_id", userId).order("created_at").range(f, t),
    ),
    fetchAll((f, t) =>
      supabase.from("user_blocks").select("created_at, user:profiles!user_blocks_blocked_id_fkey(username)").eq("blocker_id", userId).order("created_at").range(f, t),
    ),
    fetchAll((f, t) =>
      supabase.from("user_mutes").select("created_at, user:profiles!user_mutes_muted_id_fkey(username)").eq("muter_id", userId).order("created_at").range(f, t),
    ),
    fetchAll((f, t) =>
      supabase.from("activity_logs").select("type, from_status, to_status, progress, created_at, work_id").eq("user_id", userId).order("created_at").range(f, t),
    ),
  ]);
  if (profile.error) throw new Error(`プロフィールの取得に失敗しました: ${profile.error.message}`);
  const d = details.data?.[0];
  const names = (rows: Array<{ created_at: string; user: { username: string } | null }>) =>
    rows.flatMap((r) => (r.user ? [{ username: r.user.username, since: r.created_at }] : []));

  return {
    exported_at: new Date().toISOString(),
    format_version: 1,
    account: { ...profile.data, email, bio: d?.bio ?? null, website: d?.website ?? null },
    reviews,
    library,
    favorites,
    comments,
    review_likes: likes,
    following: names(following),
    followers: names(followers),
    blocked_users: names(blocks),
    muted_users: names(mutes),
    activity,
  };
}
