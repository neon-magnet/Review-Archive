import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { CommentWithAuthor, Paginated, ProfileSummary, ReviewWithMeta } from "./types";
import { isUuid } from "./works";

const REVIEW_SELECT = `*,
  author:profiles!reviews_user_id_fkey(id, username, display_name, avatar_url),
  work:works!reviews_work_id_fkey(id, title, media_type, cover_url),
  review_likes(count),
  review_comments(count)` as const;

type RawReview = {
  author: ProfileSummary | null;
  work: ReviewWithMeta["work"] | null;
  review_likes: Array<{ count: number }> | null;
  review_comments: Array<{ count: number }> | null;
} & Omit<ReviewWithMeta, "author" | "work" | "like_count" | "comment_count" | "liked_by_me">;

async function attachLikedByMe(rows: RawReview[], viewerId: string | null): Promise<ReviewWithMeta[]> {
  let liked = new Set<string>();
  if (viewerId && rows.length) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("review_likes")
      .select("review_id")
      .eq("user_id", viewerId)
      .in(
        "review_id",
        rows.map((r) => r.id),
      );
    liked = new Set((data ?? []).map((l) => l.review_id));
  }
  return rows
    .filter((r) => r.author && r.work)
    .map(({ review_likes, review_comments, author, work, ...rest }) => ({
      ...rest,
      author: author!,
      work: work!,
      like_count: review_likes?.[0]?.count ?? 0,
      comment_count: review_comments?.[0]?.count ?? 0,
      liked_by_me: liked.has(rest.id),
    }));
}

export type ReviewListParams = {
  workId?: string;
  userId?: string;
  userIds?: string[];
  mediaType?: string;
  sort?: "newest" | "rating_high" | "rating_low";
  page?: number;
  pageSize?: number;
  viewerId?: string | null;
};

export async function listReviews(params: ReviewListParams): Promise<Paginated<ReviewWithMeta>> {
  const supabase = await createClient();
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 20;

  if (params.userIds && params.userIds.length === 0) return { items: [], total: 0, page, pageSize };

  // ジャンル絞り込みは works を inner join する
  const select = params.mediaType
    ? REVIEW_SELECT.replace("work:works!reviews_work_id_fkey(", "work:works!reviews_work_id_fkey!inner(")
    : REVIEW_SELECT;
  let query = supabase.from("reviews").select(select, { count: "exact" });
  if (params.workId) query = query.eq("work_id", params.workId);
  if (params.userId) query = query.eq("user_id", params.userId);
  if (params.userIds) query = query.in("user_id", params.userIds);
  if (params.mediaType) query = query.eq("work.media_type", params.mediaType);

  switch (params.sort ?? "newest") {
    case "rating_high":
      query = query.order("rating", { ascending: false }).order("created_at", { ascending: false });
      break;
    case "rating_low":
      query = query.order("rating", { ascending: true }).order("created_at", { ascending: false });
      break;
    default:
      query = query.order("created_at", { ascending: false });
  }
  query = query.order("id").range((page - 1) * pageSize, page * pageSize - 1);

  const { data, count, error } = await query;
  if (error) throw new Error(`レビューの取得に失敗しました: ${error.message}`);
  const items = await attachLikedByMe((data ?? []) as unknown as RawReview[], params.viewerId ?? null);
  return { items, total: count ?? 0, page, pageSize };
}

/** いいね数の多いレビュー（直近 days 日） */
export async function listPopularReviews(viewerId: string | null, days = 90, limit = 10): Promise<ReviewWithMeta[]> {
  const supabase = await createClient();
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  const { data: likes } = await supabase.from("review_likes").select("review_id").gte("created_at", since).limit(5000);
  const counts = new Map<string, number>();
  for (const l of likes ?? []) counts.set(l.review_id, (counts.get(l.review_id) ?? 0) + 1);
  const ids = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id);
  if (ids.length === 0) return [];
  const { data, error } = await supabase.from("reviews").select(REVIEW_SELECT).in("id", ids);
  if (error) throw new Error(error.message);
  const items = await attachLikedByMe((data ?? []) as unknown as RawReview[], viewerId);
  return items.sort((a, b) => b.like_count - a.like_count || b.created_at.localeCompare(a.created_at));
}

export async function getReview(id: string, viewerId: string | null): Promise<ReviewWithMeta | null> {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("reviews").select(REVIEW_SELECT).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const [item] = await attachLikedByMe([data as unknown as RawReview], viewerId);
  return item ?? null;
}

export async function getMyReviewForWork(workId: string, userId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("reviews").select("*").eq("work_id", workId).eq("user_id", userId).maybeSingle();
  return data;
}

export async function listComments(reviewId: string): Promise<CommentWithAuthor[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("review_comments")
    .select("*, author:profiles!review_comments_user_id_fkey(id, username, display_name, avatar_url)")
    .eq("review_id", reviewId)
    .order("created_at", { ascending: true })
    .limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []).filter((c) => c.author) as CommentWithAuthor[];
}
