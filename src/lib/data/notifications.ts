import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { NotificationWithMeta } from "./types";

export async function listNotifications(userId: string, limit = 50): Promise<NotificationWithMeta[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select(
      `*,
       actor:profiles!notifications_actor_id_fkey(id, username, display_name, avatar_url),
       review:reviews(id, work:works(id, title)),
       comment:review_comments(body)`,
    )
    .eq("recipient_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []).filter((n) => n.actor) as NotificationWithMeta[];
}

export async function countUnreadNotifications(userId: string): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", userId)
    .eq("is_read", false);
  return count ?? 0;
}
