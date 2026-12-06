import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Heart, MessageCircle, UserPlus } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { MarkReadOnView } from "@/components/layout/mark-read-on-view";
import { UserAvatar } from "@/components/users/user-avatar";
import { requireUser } from "@/lib/data/auth";
import { listNotifications } from "@/lib/data/notifications";
import type { NotificationWithMeta } from "@/lib/data/types";
import { cn, formatRelativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "通知" };

function describe(n: NotificationWithMeta): { icon: React.ReactNode; text: React.ReactNode; href: string } {
  const name = <span className="font-semibold">{n.actor.display_name}</span>;
  const workTitle = n.review?.work?.title ?? "作品";
  switch (n.type) {
    case "follow":
      return { icon: <UserPlus className="size-4 text-sky-400" />, text: <>{name} さんにフォローされました</>, href: `/users/${n.actor.username}` };
    case "review_like":
      return {
        icon: <Heart className="size-4 fill-rose-400 text-rose-400" />,
        text: <>{name} さんが「{workTitle}」のレビューにいいねしました</>,
        href: `/reviews/${n.review_id}`,
      };
    case "review_comment":
      return {
        icon: <MessageCircle className="size-4 text-emerald-400" />,
        text: <>{name} さんが「{workTitle}」のレビューにコメントしました</>,
        href: `/reviews/${n.review_id}#comments`,
      };
  }
}

export default async function NotificationsPage() {
  const user = await requireUser("/notifications");
  const notifications = await listNotifications(user.id);
  const hasUnread = notifications.some((n) => !n.is_read);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="通知" />
      <MarkReadOnView hasUnread={hasUnread} />
      {notifications.length === 0 ? (
        <EmptyState icon={<Bell />} title="通知はありません" description="フォロー・いいね・コメントがあるとここに表示されます。" />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {notifications.map((n) => {
            const d = describe(n);
            return (
              <li key={n.id} data-testid="notification">
                <Link href={d.href} className={cn("flex gap-3 p-4 hover:bg-accent/40", !n.is_read && "bg-primary/5")}>
                  <div className="relative shrink-0">
                    <UserAvatar user={n.actor} className="size-10" />
                    <span className="absolute -right-1 -bottom-1 rounded-full bg-card p-0.5">{d.icon}</span>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm">{d.text}</p>
                    {n.comment?.body && <p className="line-clamp-2 text-sm text-muted-foreground">「{n.comment.body}」</p>}
                    <time dateTime={n.created_at} className="text-xs text-muted-foreground">
                      {formatRelativeTime(n.created_at)}
                    </time>
                  </div>
                  {!n.is_read && <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" aria-label="未読" />}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
