"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"];

const MESSAGES: Record<NotificationRow["type"], string> = {
  follow: "新しいフォロワーがいます",
  review_like: "あなたのレビューにいいねがつきました",
  review_comment: "あなたのレビューにコメントがつきました",
  comment_reply: "あなたのコメントに返信がありました",
  system: "運営からのお知らせがあります",
};

async function fetchUnreadCount(): Promise<number> {
  const res = await fetch("/api/notifications/unread-count", {
    cache: "no-store",
  });
  if (!res.ok) return 0;
  const json = (await res.json()) as { count: number };
  return json.count;
}

/**
 * 未読通知数。Supabase Realtime で本人宛ての通知の追加を即時に受け取り（RLS により
 * 他人の通知は配信されない）、接続できない環境では 60 秒ごとのポーリングで補う。
 */
export function NotificationBell({
  userId,
  initialCount,
}: {
  userId: string;
  initialCount: number;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const [live, setLive] = useState(false);
  // 購読をページ遷移のたびに張り直さないよう、現在のパスは ref で参照する
  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const { data: count = initialCount } = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: fetchUnreadCount,
    initialData: initialCount,
    // リアルタイム接続中はポーリング間隔を延ばす（取りこぼし対策として完全には止めない）
    refetchInterval: live ? 300_000 : 60_000,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    const start = async () => {
      // Realtime は接続時のトークンで RLS を評価するため、購読前にセッションのトークンを渡す
      const { data } = await supabase.auth.getSession();
      if (cancelled || !data.session) return;
      await supabase.realtime.setAuth(data.session.access_token);
      if (cancelled) return;
      channel = supabase
        .channel(`notifications:${userId}`)
        .on<NotificationRow>(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
          (payload) => {
            void queryClient.invalidateQueries({ queryKey: ["notifications", "unread-count"] });
            const row = payload.new;
            const message = row.type === "system" && row.title ? row.title : MESSAGES[row.type];
            toast(message, { action: { label: "見る", onClick: () => router.push("/notifications") } });
            if (pathnameRef.current === "/notifications") router.refresh();
          },
        )
        .on<NotificationRow>(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
          () => void queryClient.invalidateQueries({ queryKey: ["notifications", "unread-count"] }),
        )
        .subscribe((status) => setLive(status === "SUBSCRIBED"));
    };
    void start();
    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [userId, queryClient, router]);

  return (
    <Button asChild variant="ghost" size="icon" className="relative">
      <Link
        href="/notifications"
        aria-label={count > 0 ? `通知（未読 ${count} 件）` : "通知"}
        data-live={live ? "true" : "false"}
      >
        <Bell className="size-5" />
        {count > 0 && (
          <span className="absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-4 font-bold text-primary-foreground">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </Link>
    </Button>
  );
}
