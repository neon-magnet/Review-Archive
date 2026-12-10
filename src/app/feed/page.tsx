import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, SectionHeader } from "@/components/layout/page-header";
import { Pagination } from "@/components/layout/pagination";
import { TabLinks, buildHref } from "@/components/layout/tab-links";
import { ReviewCard } from "@/components/reviews/review-card";
import { ActivityList } from "@/components/library/activity-list";
import { UserAvatar } from "@/components/users/user-avatar";
import { FollowButton } from "@/components/users/follow-button";
import { requireUser } from "@/lib/data/auth";
import { getHiddenUserIds, listReviews } from "@/lib/data/reviews";
import { listActivity } from "@/lib/data/library";
import { getFollowingIds, suggestUsers } from "@/lib/data/profiles";
import { listCategories } from "@/lib/data/works";
import { clampPage, firstParam } from "@/lib/utils";

export const metadata: Metadata = { title: "フィード" };

export default async function FeedPage({ searchParams }: PageProps<"/feed">) {
  const user = await requireUser("/feed");
  const sp = await searchParams;
  const tab = firstParam(sp.tab) === "activity" ? "activity" : "reviews";
  const page = clampPage(firstParam(sp.page));
  const [followingIds, hidden, categories, suggestions] = await Promise.all([
    getFollowingIds(user.id),
    getHiddenUserIds(user.id),
    listCategories(),
    suggestUsers(user.id, 6),
  ]);

  let content: React.ReactNode;
  if (followingIds.length === 0) {
    content = (
      <EmptyState
        icon={<Users />}
        title="まだ誰もフォローしていません"
        description="気になるレビュアーをフォローすると、レビューや活動がここに表示されます。"
        action={
          <Button asChild>
            <Link href="/reviews">レビューを読む</Link>
          </Button>
        }
      />
    );
  } else if (tab === "reviews") {
    const result = await listReviews({ userIds: followingIds, page, viewerId: user.id });
    content =
      result.items.length === 0 ? (
        <EmptyState title="フォロー中のユーザーのレビューはまだありません" />
      ) : (
        <>
          <div className="space-y-4">
            {result.items.map((r) => (
              <ReviewCard key={r.id} review={r} viewerId={user.id} />
            ))}
          </div>
          <Pagination page={result.page} pageSize={result.pageSize} total={result.total} basePath="/feed" params={{}} />
        </>
      );
  } else {
    const items = await listActivity({ userIds: followingIds, limit: 50, excludeUserIds: hidden });
    content = items.length === 0 ? <EmptyState title="最近の活動はありません" /> : <ActivityList items={items} categories={categories} />;
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_280px]">
      <div className="min-w-0">
        <PageHeader title="フィード" description={`フォロー中の ${followingIds.length} 人の最新情報`} />
        <TabLinks
          label="フィードの種類"
          className="mb-4"
          items={[
            { href: "/feed", label: "レビュー", active: tab === "reviews" },
            { href: buildHref("/feed", { tab: "activity" }), label: "ライブラリの活動", active: tab === "activity" },
          ]}
        />
        {content}
      </div>
      {suggestions.length > 0 && (
        <aside>
          <section className="rounded-xl border bg-card p-4">
            <SectionHeader title="おすすめのレビュアー" />
            <ul className="space-y-3">
              {suggestions.map((u) => (
                <li key={u.id} className="flex items-center gap-2">
                  <Link href={`/users/${u.username}`} className="flex min-w-0 flex-1 items-center gap-2 hover:text-primary">
                    <UserAvatar user={u} className="size-8" />
                    <span className="truncate text-sm font-medium">{u.display_name}</span>
                  </Link>
                  <FollowButton userId={u.id} following={false} isLoggedIn size="sm" />
                </li>
              ))}
            </ul>
          </section>
        </aside>
      )}
    </div>
  );
}
