"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCheck, Circle, CircleCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { markAllNotificationsRead, setNotificationRead } from "@/app/actions/notifications";
import { cn } from "@/lib/utils";

export function MarkAllReadButton({ disabled }: { disabled?: boolean }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={disabled || pending}
      onClick={() =>
        startTransition(async () => {
          const res = await markAllNotificationsRead();
          if (!res.ok) return void toast.error(res.error);
          queryClient.setQueryData(["notifications", "unread-count"], 0);
          router.refresh();
        })
      }
    >
      <CheckCheck />
      すべて既読にする
    </Button>
  );
}

/** 通知 1 件。開くと既読になり、未読/既読を切り替えられる */
export function NotificationLink({
  id,
  href,
  unread,
  children,
}: {
  id: string;
  href: string | null;
  unread: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, startTransition] = useTransition();
  const toggle = (read: boolean) =>
    startTransition(async () => {
      const res = await setNotificationRead(id, read);
      if (!res.ok) return void toast.error(res.error);
      void queryClient.invalidateQueries({ queryKey: ["notifications", "unread-count"] });
      router.refresh();
    });
  const body = <div className="flex min-w-0 flex-1 gap-3">{children}</div>;
  return (
    <div className={cn("flex items-start gap-2 p-4", unread && "bg-primary/5")}>
      {href ? (
        <Link
          href={href}
          className="flex min-w-0 flex-1 gap-3 hover:opacity-90"
          onClick={() => {
            if (unread) void setNotificationRead(id, true).then(() => queryClient.invalidateQueries({ queryKey: ["notifications", "unread-count"] }));
          }}
        >
          {body}
        </Link>
      ) : (
        body
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={pending}
        className="shrink-0 text-muted-foreground"
        aria-label={unread ? "既読にする" : "未読に戻す"}
        title={unread ? "既読にする" : "未読に戻す"}
        onClick={() => toggle(unread)}
      >
        {unread ? <Circle className="fill-primary text-primary" /> : <CircleCheck />}
      </Button>
    </div>
  );
}
