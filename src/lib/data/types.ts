import type { Tables } from "@/types/database";
import type { LibraryStatus, ReviewStatus, WorkStatus, NotificationType } from "@/lib/constants";

/** profiles のうちクライアントが参照できる列（bio 等は get_profile_details 経由） */
export const PROFILE_COLUMNS = "id, username, display_name, avatar_url, is_public, role, suspended_at, created_at, updated_at";
export const PROFILE_SUMMARY_COLUMNS = "id, username, display_name, avatar_url";

export type Profile = Pick<
  Tables<"profiles">,
  "id" | "username" | "display_name" | "avatar_url" | "is_public" | "role" | "suspended_at" | "created_at" | "updated_at"
>;
export type ProfileSummary = Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;
export type Work = Tables<"works">;
export type Genre = Tables<"genres">;
export type Category = Tables<"categories">;

/** library_items のうち他者も参照できる列（personal_note は本人のみ my_library_notes 経由） */
export const LIBRARY_COLUMNS =
  "id, user_id, work_id, status, started_at, completed_at, consumption_count, progress_percent, progress_current, progress_total, progress_detail, created_at, updated_at";
export type LibraryItem = Omit<Tables<"library_items">, "personal_note">;

export type CurrentUser = {
  id: string;
  email: string | null;
  profile: Profile;
  isAdmin: boolean;
  isSuspended: boolean;
};

/** 作品カード表示用 */
export type WorkCardData = {
  id: string;
  title: string;
  category: string;
  cover_image_url: string | null;
  release_date: string | null;
  is_sample: boolean;
  score_avg: number | null;
  review_count: number;
  library_count: number;
};

export type WorkDetail = Work & {
  creators: Array<{ id: string; name: string; role: string }>;
  genres: Array<{ id: string; name: string; slug: string }>;
  tags: Array<{ id: string; name: string; slug: string }>;
  stats: {
    review_count: number;
    score_avg: number | null;
    library_count: number;
    completed_count: number;
    favorite_count: number;
  };
  creator: ProfileSummary | null;
};

import type { GateResult } from "@/lib/progress-gate";

export type ReviewListItem = {
  id: string;
  title: string | null;
  excerpt: string;
  overall_score: number | null;
  is_spoiler: boolean;
  has_inline_spoiler: boolean;
  /** 何話・何巻時点の感想か（単位のないカテゴリでは null） */
  progress_point: number | null;
  /** 「7話」のような表記 */
  progress_label: string | null;
  /** 閲覧者に対して本文を伏せるか（進捗・ネタバレ指定。サーバー側で判定） */
  gate: GateResult;
  status: ReviewStatus;
  like_count: number;
  comment_count: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  author: ProfileSummary;
  work: Pick<WorkCardData, "id" | "title" | "category" | "cover_image_url" | "is_sample">;
  liked_by_me: boolean;
};

export type ReviewDetail = ReviewListItem & {
  body: string;
  scores: Partial<Record<string, number>>;
  tags: Array<{ id: string; name: string; slug: string }>;
  images: Array<{ id: string; url: string | null; alt: string | null; storage_path: string }>;
  user_id: string;
  work_id: string;
};

export type CommentWithAuthor = {
  id: string;
  review_id: string;
  user_id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  updated_at: string;
  author: ProfileSummary;
  replies: CommentWithAuthor[];
};

export type LibraryItemWithWork = LibraryItem & {
  work: WorkCardData & { status: WorkStatus };
  my_score: number | null;
  is_favorite: boolean;
  personal_note: string | null;
};

export type NotificationWithMeta = {
  id: string;
  type: NotificationType;
  created_at: string;
  read_at: string | null;
  title: string | null;
  body: string | null;
  link: string | null;
  actor: ProfileSummary | null;
  review: { id: string; work: { id: string; title: string } | null } | null;
  comment: { body: string } | null;
};

export type ActivityItem = {
  id: string;
  type: Tables<"activity_logs">["type"];
  from_status: LibraryStatus | null;
  to_status: LibraryStatus | null;
  progress: number | null;
  created_at: string;
  user: ProfileSummary;
  work: Pick<WorkCardData, "id" | "title" | "category" | "cover_image_url">;
};

export type Paginated<T> = { items: T[]; total: number; page: number; pageSize: number };
