import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Profile, ProfileSummary } from "./types";

export async function getProfileByUsername(username: string): Promise<Profile | null> {
  if (!/^[a-z0-9_]{3,20}$/i.test(username)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("*").ilike("username", username).maybeSingle();
  return data;
}

export async function getProfileCounts(userId: string) {
  const supabase = await createClient();
  const [reviews, followers, following, library] = await Promise.all([
    supabase.from("reviews").select("id", { count: "exact", head: true }).eq("user_id", userId),
    supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("following_id", userId),
    supabase.from("follows").select("following_id", { count: "exact", head: true }).eq("follower_id", userId),
    supabase.from("library_entries").select("work_id", { count: "exact", head: true }).eq("user_id", userId),
  ]);
  return {
    reviews: reviews.count ?? 0,
    followers: followers.count ?? 0,
    following: following.count ?? 0,
    library: library.count ?? 0,
  };
}

export async function isFollowing(followerId: string, followingId: string): Promise<boolean> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("follows")
    .select("follower_id", { count: "exact", head: true })
    .eq("follower_id", followerId)
    .eq("following_id", followingId);
  return (count ?? 0) > 0;
}

export async function getFollowingIds(userId: string): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("follows").select("following_id").eq("follower_id", userId).limit(5000);
  return (data ?? []).map((f) => f.following_id);
}

const SUMMARY = "id, username, display_name, avatar_url, bio" as const;
export type ProfileListItem = ProfileSummary & { bio: string | null };

export async function listFollowers(userId: string): Promise<ProfileListItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("follows")
    .select(`created_at, profile:profiles!follows_follower_id_fkey(${SUMMARY})`)
    .eq("following_id", userId)
    .order("created_at", { ascending: false })
    .limit(500);
  return (data ?? []).flatMap((f) => (f.profile ? [f.profile] : []));
}

export async function listFollowing(userId: string): Promise<ProfileListItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("follows")
    .select(`created_at, profile:profiles!follows_following_id_fkey(${SUMMARY})`)
    .eq("follower_id", userId)
    .order("created_at", { ascending: false })
    .limit(500);
  return (data ?? []).flatMap((f) => (f.profile ? [f.profile] : []));
}

/** おすすめユーザー: 自分以外・未フォローで、レビュー数の多いユーザー */
export async function suggestUsers(viewerId: string | null, limit = 5): Promise<Array<ProfileListItem & { review_count: number }>> {
  const supabase = await createClient();
  const exclude = new Set<string>(viewerId ? [viewerId, ...(await getFollowingIds(viewerId))] : []);
  const { data: reviews } = await supabase
    .from("reviews")
    .select("user_id")
    .order("created_at", { ascending: false })
    .limit(1000);
  const counts = new Map<string, number>();
  for (const r of reviews ?? []) if (!exclude.has(r.user_id)) counts.set(r.user_id, (counts.get(r.user_id) ?? 0) + 1);
  const ids = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id);
  if (ids.length === 0) return [];
  const { data } = await supabase.from("profiles").select(SUMMARY).in("id", ids);
  return (data ?? [])
    .map((p) => ({ ...p, review_count: counts.get(p.id) ?? 0 }))
    .sort((a, b) => b.review_count - a.review_count);
}
