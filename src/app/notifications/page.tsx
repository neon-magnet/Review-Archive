import type { Metadata } from "next";
import { Bell, Heart, Megaphone, MessageCircle, Reply, UserPlus } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { TabLinks } from "@/components/layout/tab-links";
import { MarkAllReadButton, NotificationLink } from "@/components/layout/notification-actions";
import { UserAvatar } from "@/components/users/user-avatar";
import { requireUser } from "@/lib/data/auth";
import { countUnreadNotifications, listNotifications } from "@/lib/data/notifications";
import type { NotificationWithMeta } from "@/lib/data/types";
import { firstParam, formatRelativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "通知" };

function describe(n: NotificationWithMeta): { icon: React.ReactNode; text: React.ReactNode; href: string | null } {
  const name = <span className="font-semibold">{n.actor?.display_name ?? "退会したユーザー"}</span>;
  const workTitle = n.review?.work?.title ?? "作品";
  const reviewHref = n.review ? `/reviews/${n.review.id}` : null;
  switch (n.type) {
    case "follow":
      return { icon: <UserPlus className="size-4 text-sky-400" />, text: <>{name} さんにフォローされました</>, href: n.actor ? `/users/${n.actor.username}` : null };
    case "review_like":
      return { icon: <Heart className="size-4 fill-rose-400 text-rose-400" />, text: <>{name} さんが「{workTitle}」のレビューにいいねしました</>, href: reviewHref };
    case "review_comment":
      return {
        icon: <MessageCircle className="size-4 text-emerald-400" />,
        text: <>{name} さんが「{workTitle}」のレビューにコメントしました</>,
        href: reviewHref && `${reviewHref}#comments`,
      };
    case "comment_reply":
      return {
        icon: <Reply className="size-4 text-violet-400" />,
        text: <>{name} さんがあなたのコメントに返信しました（「{workTitle}」）</>,
        href: reviewHref && `${reviewHref}#comments`,
      };
    case "system":
      return {
        icon: <Megaphone className="size-4 text-amber-400" />,
        text: (
          <>
            <span className="font-semibold">{n.title ?? "運営からのお知らせ"}</span>
            {n.body && <span className="mt-1 block whitespace-pre-wrap text-muted-foreground">{n.body}</span>}
          </>
        ),
        href: n.link && n.link.startsWith("/") ? n.link : null,
      };
  }
}

export default async function NotificationsPage({ searchParams }: PageProps<"/notifications">) {
  const user = await requireUser("/notifications");
  const unreadOnly = firstParam((await searchParams).filter) === "unread";
  const [notifications, unread] = await Promise.all([listNotifications(user.id, 100, unreadOnly), countUnreadNotifications(user.id)]);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="通知" actions={<MarkAllReadButton disabled={unread === 0} />} />
      <TabLinks
        label="通知の絞り込み"
        className="mb-4"
        items={[
          { href: "/notifications", label: "すべて", active: !unreadOnly },
          { href: "/notifications?filter=unread", label: "未読", active: unreadOnly, count: unread },
        ]}
      />
      {notifications.length === 0 ? (
        <EmptyState
          icon={<Bell />}
          title={unreadOnly ? "未読の通知はありません" : "通知はありません"}
          description="フォロー・いいね・コメント・返信・運営からのお知らせがここに表示されます。"
        />
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {notifications.map((n) => {
            const d = describe(n);
            return (
              <li key={n.id} data-testid="notification">
                <NotificationLink id={n.id} href={d.href} unread={!n.read_at}>
                  <div className="relative shrink-0">
                    {n.actor ? (
                      <UserAvatar user={n.actor} className="size-10" />
                    ) : (
                      <span className="flex size-10 items-center justify-center rounded-full bg-muted">
                        <Megaphone className="size-4" />
                      </span>
                    )}
                    <span className="absolute -right-1 -bottom-1 rounded-full bg-card p-0.5">{d.icon}</span>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm">{d.text}</p>
                    {n.comment?.body && <p className="line-clamp-2 text-sm text-muted-foreground">「{n.comment.body}」</p>}
                    <time dateTime={n.created_at} className="text-xs text-muted-foreground">
                      {formatRelativeTime(n.created_at)}
                    </time>
                  </div>
                </NotificationLink>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
