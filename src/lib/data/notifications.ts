import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { NotificationWithMeta } from "./types";

export async function listNotifications(userId: string, limit = 50, unreadOnly = false): Promise<NotificationWithMeta[]> {
  const supabase = await createClient();
  let query = supabase
    .from("notifications")
    .select(
      `id, type, created_at, read_at, title, body, link,
       actor:profiles!notifications_actor_id_fkey(id, username, display_name, avatar_url),
       review:reviews(id, work:works(id, title)),
       comment:comments(body)`,
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (unreadOnly) query = query.is("read_at", null);
  const { data, error } = await query;
  if (error) throw new Error(`通知の取得に失敗しました: ${error.message}`);
  return (data ?? []) as NotificationWithMeta[];
}

export async function countUnreadNotifications(userId: string): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("read_at", null);
  return count ?? 0;
}
