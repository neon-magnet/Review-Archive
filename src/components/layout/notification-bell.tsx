"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";

async function fetchUnreadCount(): Promise<number> {
  const res = await fetch("/api/notifications/unread-count", { cache: "no-store" });
  if (!res.ok) return 0;
  const json = (await res.json()) as { count: number };
  return json.count;
}

/** 未読通知数を 60 秒ごとにポーリング（TanStack Query） */
export function NotificationBell({ initialCount }: { initialCount: number }) {
  const { data: count = initialCount } = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: fetchUnreadCount,
    initialData: initialCount,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  return (
    <Button asChild variant="ghost" size="icon" className="relative">
      <Link href="/notifications" aria-label={count > 0 ? `通知（未読 ${count} 件）` : "通知"}>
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
