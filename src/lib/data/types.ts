import type { Database, Tables } from "@/types/database";

export type Profile = Tables<"profiles">;
export type ProfileSummary = Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;
export type Work = Tables<"works">;
export type LibraryEntry = Tables<"library_entries">;
export type Review = Tables<"reviews">;
export type MediaType = Tables<"media_types">;
export type WorkWithStatsRow = Database["public"]["Views"]["works_with_stats"]["Row"];

/** 作品カード表示用 */
export type WorkCardData = {
  id: string;
  title: string;
  media_type: string;
  cover_url: string | null;
  release_date: string | null;
  status: Work["status"];
  rating_avg: number | null;
  review_count: number;
  library_count: number;
};

export type WorkDetail = Work & {
  creators: Array<{ name: string; role: string; id: string }>;
  tags: Array<{ id: string; name: string }>;
  stats: {
    review_count: number;
    rating_avg: number | null;
    library_count: number;
    favorite_count: number;
  };
  creator: ProfileSummary | null;
};

export type ReviewWithMeta = Review & {
  author: ProfileSummary;
  work: Pick<Work, "id" | "title" | "media_type" | "cover_url">;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
};

export type CommentWithAuthor = Tables<"review_comments"> & { author: ProfileSummary };

export type LibraryEntryWithWork = LibraryEntry & { work: WorkCardData };

export type NotificationWithMeta = Tables<"notifications"> & {
  actor: ProfileSummary;
  review: { id: string; work: { id: string; title: string } | null } | null;
  comment: { body: string } | null;
};

export type CurrentUser = {
  id: string;
  email: string | null;
  profile: Profile;
};

export type Paginated<T> = { items: T[]; total: number; page: number; pageSize: number };
