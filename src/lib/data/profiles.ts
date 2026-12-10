import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { PROFILE_COLUMNS, PROFILE_SUMMARY_COLUMNS, type Profile, type ProfileSummary } from "./types";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** /users/[id] の id はユーザー ID（UUID）またはユーザー名 */
export const getProfile = cache(async (idOrUsername: string): Promise<Profile | null> => {
  const supabase = await createClient();
  if (UUID_RE.test(idOrUsername)) {
    const { data } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", idOrUsername).maybeSingle();
    return data;
  }
  if (!/^[a-z0-9_]{3,20}$/i.test(idOrUsername)) return null;
  const { data } = await supabase.from("profiles").select(PROFILE_COLUMNS).ilike("username", idOrUsername).maybeSingle();
  return data;
});

/** 自己紹介など（非公開プロフィールは本人・管理者のみ。can_view = false なら閲覧不可） */
export const getProfileDetails = cache(async (userId: string) => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_profile_details", { p_id: userId });
  const row = data?.[0];
  return {
    bio: row?.bio ?? null,
    website: row?.website ?? null,
    suspended_reason: row?.suspended_reason ?? null,
    canView: Boolean(row?.can_view),
  };
});

export const getProfileCounts = cache(async (userId: string) => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_profile_counts", { p_id: userId });
  const row = data?.[0];
  return {
    followers: row?.followers ?? 0,
    following: row?.following ?? 0,
    reviews: row?.reviews ?? 0,
    avg_score: row?.avg_score == null ? null : Number(row.avg_score),
    library: row?.library ?? 0,
    completed: row?.completed ?? 0,
  };
});

export async function getRelationship(viewerId: string, targetId: string) {
  const supabase = await createClient();
  const [following, followedBy, blocked, muted] = await Promise.all([
    supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("follower_id", viewerId).eq("following_id", targetId),
    supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("follower_id", targetId).eq("following_id", viewerId),
    supabase.from("user_blocks").select("blocker_id", { count: "exact", head: true }).eq("blocker_id", viewerId).eq("blocked_id", targetId),
    supabase.from("user_mutes").select("muter_id", { count: "exact", head: true }).eq("muter_id", viewerId).eq("muted_id", targetId),
  ]);
  return {
    isFollowing: (following.count ?? 0) > 0,
    isFollowedBy: (followedBy.count ?? 0) > 0,
    isBlocking: (blocked.count ?? 0) > 0,
    isMuting: (muted.count ?? 0) > 0,
  };
}

export async function getFollowingIds(userId: string): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("follows").select("following_id").eq("follower_id", userId).limit(5000);
  return (data ?? []).map((f) => f.following_id);
}

export async function listFollowers(userId: string): Promise<ProfileSummary[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("follows")
    .select(`created_at, profile:profiles!follows_follower_id_fkey(${PROFILE_SUMMARY_COLUMNS})`)
    .eq("following_id", userId)
    .order("created_at", { ascending: false })
    .limit(500);
  return (data ?? []).flatMap((f) => (f.profile ? [f.profile] : []));
}

export async function listFollowing(userId: string): Promise<ProfileSummary[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("follows")
    .select(`created_at, profile:profiles!follows_following_id_fkey(${PROFILE_SUMMARY_COLUMNS})`)
    .eq("follower_id", userId)
    .order("created_at", { ascending: false })
    .limit(500);
  return (data ?? []).flatMap((f) => (f.profile ? [f.profile] : []));
}

export async function listBlockedAndMuted(userId: string) {
  const supabase = await createClient();
  const [{ data: blocks }, { data: mutes }] = await Promise.all([
    supabase.from("user_blocks").select(`created_at, profile:profiles!user_blocks_blocked_id_fkey(${PROFILE_SUMMARY_COLUMNS})`).eq("blocker_id", userId),
    supabase.from("user_mutes").select(`created_at, profile:profiles!user_mutes_muted_id_fkey(${PROFILE_SUMMARY_COLUMNS})`).eq("muter_id", userId),
  ]);
  return {
    blocked: (blocks ?? []).flatMap((b) => (b.profile ? [b.profile] : [])),
    muted: (mutes ?? []).flatMap((m) => (m.profile ? [m.profile] : [])),
  };
}

/** おすすめユーザー: 自分以外・未フォローで、最近のレビューが多い公開ユーザー */
export async function suggestUsers(viewerId: string | null, limit = 5): Promise<Array<ProfileSummary & { review_count: number }>> {
  const supabase = await createClient();
  const exclude = new Set<string>(viewerId ? [viewerId, ...(await getFollowingIds(viewerId))] : []);
  const { data: reviews } = await supabase
    .from("reviews")
    .select("user_id")
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(1000);
  const counts = new Map<string, number>();
  for (const r of reviews ?? []) if (!exclude.has(r.user_id)) counts.set(r.user_id, (counts.get(r.user_id) ?? 0) + 1);
  const ids = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([id]) => id);
  if (ids.length === 0) return [];
  const { data } = await supabase.from("profiles").select(PROFILE_SUMMARY_COLUMNS).in("id", ids).is("suspended_at", null);
  return (data ?? []).map((p) => ({ ...p, review_count: counts.get(p.id) ?? 0 })).sort((a, b) => b.review_count - a.review_count);
}
