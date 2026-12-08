import "server-only";
import { cache } from "react";
import { createClient, type ServerSupabaseClient } from "@/lib/supabase/server";
import { PAGE_SIZE, type ReviewSort } from "@/lib/constants";
import { hasInlineSpoiler, toPlainText } from "@/lib/markdown";
import { formatProgressPoint, progressGate, type ViewerProgress } from "@/lib/progress-gate";
import { listCategories } from "./works";
import { PROFILE_SUMMARY_COLUMNS, type CommentWithAuthor, type Paginated, type ReviewDetail, type ReviewListItem } from "./types";

const REVIEW_LIST_SELECT = `id, user_id, work_id, title, body, overall_score, is_spoiler, progress_point, status, like_count, comment_count,
  published_at, created_at, updated_at,
  author:profiles!reviews_user_id_fkey(${PROFILE_SUMMARY_COLUMNS}),
  work:works!inner(id, title, category, cover_image_url, is_sample)`;

type ReviewRow = {
  id: string;
  user_id: string;
  work_id: string;
  title: string | null;
  body: string;
  overall_score: number | null;
  is_spoiler: boolean;
  progress_point: number | null;
  status: ReviewListItem["status"];
  like_count: number;
  comment_count: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  author: ReviewListItem["author"] | null;
  work: ReviewListItem["work"] | null;
};

/** 一覧・詳細の表示に必要な閲覧者ごとの情報（いいね済み・作品ごとの進捗・カテゴリの進捗単位） */
type ListContext = {
  viewerId: string | null;
  liked: Set<string>;
  progress: Map<string, ViewerProgress>;
  units: Map<string, string | null>;
};

async function listContext(supabase: ServerSupabaseClient, viewerId: string | null | undefined, rows: ReviewRow[], liked?: Set<string>): Promise<ListContext> {
  const ids = rows.map((r) => r.id);
  const workIds = [...new Set(rows.filter((r) => r.progress_point != null && r.user_id !== viewerId).map((r) => r.work_id))];
  const [likedIds, progress, categories] = await Promise.all([
    liked ?? likedSet(supabase, viewerId, ids),
    viewerProgressMap(supabase, viewerId, workIds),
    listCategories(),
  ]);
  return { viewerId: viewerId ?? null, liked: likedIds, progress, units: new Map(categories.map((c) => [c.code, c.progress_unit])) };
}

/** 閲覧者のライブラリでの進捗（時点付きレビューがある作品のみ取得する） */
async function viewerProgressMap(supabase: ServerSupabaseClient, viewerId: string | null | undefined, workIds: string[]) {
  const map = new Map<string, ViewerProgress>();
  if (!viewerId || workIds.length === 0) return map;
  const { data } = await supabase.from("library_items").select("work_id, status, progress_current").eq("user_id", viewerId).in("work_id", workIds);
  for (const item of data ?? []) map.set(item.work_id, { status: item.status, progress_current: item.progress_current });
  return map;
}

function toListItem(row: ReviewRow, ctx: ListContext): ReviewListItem {
  const unit = ctx.units.get(row.work!.category) ?? null;
  const gate = progressGate({
    progressPoint: row.progress_point,
    progressUnit: unit,
    isSpoiler: row.is_spoiler,
    isOwner: !!ctx.viewerId && row.user_id === ctx.viewerId,
    viewer: ctx.progress.get(row.work_id) ?? null,
  });
  const progressHidden = gate.hidden && gate.reason === "progress";
  return {
    id: row.id,
    title: row.title,
    // ネタバレレビュー・閲覧者の進捗より先の時点のレビューは一覧に本文を出さない
    excerpt: row.is_spoiler || progressHidden ? "" : toPlainText(row.body, 160),
    overall_score: row.overall_score,
    is_spoiler: row.is_spoiler,
    has_inline_spoiler: hasInlineSpoiler(row.body),
    progress_point: unit ? row.progress_point : null,
    progress_label: formatProgressPoint(row.progress_point, unit),
    gate,
    status: row.status,
    like_count: row.like_count,
    comment_count: row.comment_count,
    published_at: row.published_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    author: row.author!,
    work: row.work!,
    liked_by_me: ctx.liked.has(row.id),
  };
}

async function likedSet(supabase: ServerSupabaseClient, viewerId: string | null | undefined, ids: string[]) {
  if (!viewerId || ids.length === 0) return new Set<string>();
  const { data } = await supabase.from("review_likes").select("review_id").eq("user_id", viewerId).in("review_id", ids);
  return new Set((data ?? []).map((l) => l.review_id));
}

/** 閲覧者がミュート・ブロックしているユーザー（一覧から除外する） */
export const getHiddenUserIds = cache(async (viewerId: string | null | undefined): Promise<string[]> => {
  if (!viewerId) return [];
  const supabase = await createClient();
  const [{ data: mutes }, { data: blocks }] = await Promise.all([
    supabase.from("user_mutes").select("muted_id").eq("muter_id", viewerId),
    supabase.from("user_blocks").select("blocked_id").eq("blocker_id", viewerId),
  ]);
  return [...(mutes ?? []).map((m) => m.muted_id), ...(blocks ?? []).map((b) => b.blocked_id)];
});

export type ReviewListParams = {
  workId?: string;
  userId?: string;
  userIds?: string[];
  category?: string;
  sort?: ReviewSort;
  /** 本人のプロフィールで下書き・非公開を含める */
  includeUnpublished?: boolean;
  status?: "draft" | "private" | "published";
  page?: number;
  pageSize?: number;
  viewerId?: string | null;
};

export async function listReviews(params: ReviewListParams): Promise<Paginated<ReviewListItem>> {
  const supabase = await createClient();
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? PAGE_SIZE;

  let query = supabase.from("reviews").select(REVIEW_LIST_SELECT, { count: "exact" });
  if (params.status) query = query.eq("status", params.status);
  else if (!params.includeUnpublished) query = query.eq("status", "published");
  if (params.workId) query = query.eq("work_id", params.workId);
  if (params.userId) query = query.eq("user_id", params.userId);
  if (params.userIds) {
    if (params.userIds.length === 0) return { items: [], total: 0, page, pageSize };
    query = query.in("user_id", params.userIds);
  }
  if (params.category) query = query.eq("work.category", params.category);

  const hidden = params.userId ? [] : await getHiddenUserIds(params.viewerId);
  if (hidden.length > 0) query = query.not("user_id", "in", `(${hidden.join(",")})`);

  switch (params.sort ?? "newest") {
    case "popular":
      query = query.order("like_count", { ascending: false }).order("comment_count", { ascending: false });
      break;
    case "high":
      query = query.order("overall_score", { ascending: false, nullsFirst: false });
      break;
    case "low":
      query = query.order("overall_score", { ascending: true, nullsFirst: false });
      break;
  }
  query = query
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("updated_at", { ascending: false })
    .order("id")
    .range((page - 1) * pageSize, page * pageSize - 1);

  const { data, count, error } = await query;
  if (error) throw new Error(`レビューの取得に失敗しました: ${error.message}`);
  const rows = (data ?? []).filter((r) => r.author && r.work) as ReviewRow[];
  const ctx = await listContext(supabase, params.viewerId, rows);
  return { items: rows.map((r) => toListItem(r, ctx)), total: count ?? 0, page, pageSize };
}

/** いいねしたレビュー一覧（いいねした順） */
export async function listLikedReviews(userId: string, page = 1, pageSize = PAGE_SIZE, viewerId?: string | null): Promise<Paginated<ReviewListItem>> {
  const supabase = await createClient();
  const { data: likes, count } = await supabase
    .from("review_likes")
    .select("review_id", { count: "exact" })
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);
  const ids = (likes ?? []).map((l) => l.review_id);
  if (ids.length === 0) return { items: [], total: count ?? 0, page, pageSize };
  const { data } = await supabase.from("reviews").select(REVIEW_LIST_SELECT).in("id", ids);
  const rows = ((data ?? []) as ReviewRow[]).filter((r) => r.author && r.work);
  const byId = new Map(rows.map((r) => [r.id, r]));
  // 自分のいいね一覧なら全件いいね済み。他人のいいね一覧は閲覧者自身のいいねで判定する
  const viewer = viewerId === undefined ? userId : viewerId;
  const ctx = await listContext(supabase, viewer, rows, viewer === userId ? new Set(ids) : undefined);
  return {
    items: ids.flatMap((id) => (byId.has(id) ? [toListItem(byId.get(id)!, ctx)] : [])),
    total: count ?? 0,
    page,
    pageSize,
  };
}

export const getReview = cache(async (id: string, viewerId?: string | null): Promise<ReviewDetail | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reviews")
    .select(
      `${REVIEW_LIST_SELECT},
       review_scores(aspect, score),
       review_tags(tag:tags(id, name, slug)),
       review_images(id, storage_path, alt, sort_order)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`レビューの取得に失敗しました: ${error.message}`);
  if (!data || !data.author || !data.work) return null;

  const ctx = await listContext(supabase, viewerId, [data as ReviewRow]);
  const images = [...(data.review_images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  // 非公開バケットのため、閲覧権限を確認したうえで署名付き URL を発行する（Storage の RLS で再確認される）
  let signed: Array<{ path: string | null; signedUrl: string | null }> = [];
  if (images.length > 0) {
    const { data: urls } = await supabase.storage
      .from("review-images")
      .createSignedUrls(images.map((i) => i.storage_path), 60 * 60);
    signed = urls ?? [];
  }

  return {
    ...toListItem(data as ReviewRow, ctx),
    body: data.body,
    user_id: data.user_id,
    work_id: data.work_id,
    scores: Object.fromEntries((data.review_scores ?? []).map((s) => [s.aspect, s.score])),
    tags: (data.review_tags ?? []).flatMap((t) => (t.tag ? [t.tag] : [])),
    images: images.map((img) => ({
      id: img.id,
      storage_path: img.storage_path,
      alt: img.alt,
      url: signed.find((s) => s.path === img.storage_path)?.signedUrl ?? null,
    })),
  };
});

/** ログインユーザーの、指定作品に対するレビュー（下書き含む） */
export async function getMyReviewId(userId: string, workId: string): Promise<{ id: string; status: string } | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("reviews").select("id, status").eq("user_id", userId).eq("work_id", workId).maybeSingle();
  return data;
}

export async function listComments(reviewId: string, viewerId?: string | null): Promise<CommentWithAuthor[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("comments")
    .select(`id, review_id, user_id, parent_id, body, created_at, updated_at,
             author:profiles!comments_user_id_fkey(${PROFILE_SUMMARY_COLUMNS})`)
    .eq("review_id", reviewId)
    .order("created_at", { ascending: true })
    .limit(500);
  if (error) throw new Error(`コメントの取得に失敗しました: ${error.message}`);
  const hidden = new Set(await getHiddenUserIds(viewerId));
  const all = (data ?? []).filter((c) => c.author && !hidden.has(c.user_id)) as Omit<CommentWithAuthor, "replies">[];
  const roots: CommentWithAuthor[] = [];
  const byId = new Map<string, CommentWithAuthor>();
  for (const c of all) {
    const node = { ...c, replies: [] };
    byId.set(c.id, node);
    if (!c.parent_id) roots.push(node);
  }
  for (const c of all) {
    if (c.parent_id) byId.get(c.parent_id)?.replies.push(byId.get(c.id)!);
  }
  return roots;
}

export async function listReviewRevisions(reviewId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("review_revisions")
    .select("id, title, body, overall_score, scores, is_spoiler, status, created_at")
    .eq("review_id", reviewId)
    .order("created_at", { ascending: false })
    .limit(20);
  return data ?? [];
}
