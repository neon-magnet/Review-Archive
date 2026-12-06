"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { markAllNotificationsRead } from "@/app/actions/notifications";

/** 通知ページを開いたら未読を既読にする */
export function MarkReadOnView({ hasUnread }: { hasUnread: boolean }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!hasUnread) return;
    void markAllNotificationsRead().then(() => {
      queryClient.setQueryData(["notifications", "unread-count"], 0);
      router.refresh();
    });
  }, [hasUnread, queryClient, router]);
  return null;
}
