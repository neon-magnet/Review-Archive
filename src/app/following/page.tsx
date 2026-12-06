import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Pagination } from "@/components/layout/pagination";
import { ReviewCard } from "@/components/reviews/review-card";
import { FollowButton } from "@/components/users/follow-button";
import { UserAvatar } from "@/components/users/user-avatar";
import { requireUser } from "@/lib/data/auth";
import { getFollowingIds, listFollowing, suggestUsers } from "@/lib/data/profiles";
import { listReviews } from "@/lib/data/reviews";
import { clampPage, firstParam } from "@/lib/utils";

export const metadata: Metadata = { title: "フォロー中" };

export default async function FollowingPage({ searchParams }: PageProps<"/following">) {
  const user = await requireUser("/following");
  const page = clampPage(firstParam((await searchParams).page));
  const followingIds = await getFollowingIds(user.id);
  const [timeline, following, suggestions] = await Promise.all([
    listReviews({ userIds: followingIds, page, viewerId: user.id }),
    listFollowing(user.id),
    suggestUsers(user.id, 5),
  ]);

  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_300px]">
      <div className="min-w-0">
        <PageHeader title="フォロー中" description="フォローしているユーザーの最新レビュー" />
        {timeline.items.length === 0 ? (
          <EmptyState
            icon={<Users />}
            title={followingIds.length ? "まだレビューがありません" : "まだ誰もフォローしていません"}
            description="気になるユーザーをフォローすると、ここにレビューが届きます。"
            action={
              <Button asChild>
                <Link href="/reviews">レビューを見る</Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            {timeline.items.map((r) => (
              <ReviewCard key={r.id} review={r} viewerId={user.id} />
            ))}
          </div>
        )}
        <Pagination page={timeline.page} pageSize={timeline.pageSize} total={timeline.total} basePath="/following" params={{}} />
      </div>
      <aside className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>フォロー中 ({following.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {following.length === 0 ? (
              <p className="text-sm text-muted-foreground">まだ誰もフォローしていません</p>
            ) : (
              <ul className="space-y-3">
                {following.map((u) => (
                  <li key={u.id}>
                    <Link href={`/users/${u.username}`} className="flex items-center gap-3 hover:text-primary">
                      <UserAvatar user={u} className="size-8" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{u.display_name}</p>
                        <p className="truncate text-xs text-muted-foreground">@{u.username}</p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        {suggestions.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>おすすめのユーザー</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {suggestions.map((u) => (
                  <li key={u.id} className="flex items-center gap-3">
                    <Link href={`/users/${u.username}`} className="flex min-w-0 flex-1 items-center gap-3 hover:text-primary">
                      <UserAvatar user={u} className="size-8" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{u.display_name}</p>
                        <p className="text-xs text-muted-foreground">レビュー {u.review_count}件</p>
                      </div>
                    </Link>
                    <FollowButton userId={u.id} following={false} isLoggedIn size="sm" />
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </aside>
    </div>
  );
}
