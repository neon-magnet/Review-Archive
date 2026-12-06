import type { Metadata } from "next";
import Link from "next/link";
import { MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Pagination } from "@/components/layout/pagination";
import { TabLinks, buildHref } from "@/components/layout/tab-links";
import { ReviewCard } from "@/components/reviews/review-card";
import { getCurrentUser } from "@/lib/data/auth";
import { listPopularReviews, listReviews } from "@/lib/data/reviews";
import { getFollowingIds } from "@/lib/data/profiles";
import { getMediaTypes } from "@/lib/data/media-types";
import { clampPage, firstParam } from "@/lib/utils";

export const metadata: Metadata = { title: "レビュー" };

const TABS = { latest: "新着", popular: "人気", following: "フォロー中" } as const;
type Tab = keyof typeof TABS;

export default async function ReviewsPage({ searchParams }: PageProps<"/reviews">) {
  const sp = await searchParams;
  const tabParam = firstParam(sp.tab);
  const tab: Tab = tabParam && tabParam in TABS ? (tabParam as Tab) : "latest";
  const type = firstParam(sp.type) || undefined;
  const page = clampPage(firstParam(sp.page));
  const user = await getCurrentUser();
  const mediaTypes = await getMediaTypes();
  const viewerId = user?.id ?? null;

  let items;
  let total = 0;
  let pageSize = 20;
  if (tab === "popular") {
    items = await listPopularReviews(viewerId, 90, 20);
    if (type) items = items.filter((r) => r.work.media_type === type);
    total = items.length;
  } else if (tab === "following") {
    const ids = user ? await getFollowingIds(user.id) : [];
    const res = await listReviews({ userIds: ids, mediaType: type, page, viewerId });
    items = res.items;
    total = res.total;
    pageSize = res.pageSize;
  } else {
    const res = await listReviews({ mediaType: type, page, viewerId });
    items = res.items;
    total = res.total;
    pageSize = res.pageSize;
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="レビュー" description="コミュニティの感想を読んでみましょう" />
      <TabLinks
        label="レビューの種類"
        className="mb-4"
        items={(Object.keys(TABS) as Tab[]).map((t) => ({
          href: buildHref("/reviews", { tab: t === "latest" ? undefined : t, type }),
          label: TABS[t],
          active: t === tab,
        }))}
      />
      <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
        {[{ code: "", name: "すべて" }, ...mediaTypes].map((m) => (
          <Button key={m.code || "all"} asChild size="sm" variant={(type ?? "") === m.code ? "default" : "secondary"} className="rounded-full">
            <Link href={buildHref("/reviews", { tab: tab === "latest" ? undefined : tab, type: m.code || undefined })}>{m.name}</Link>
          </Button>
        ))}
      </div>

      {tab === "following" && !user ? (
        <EmptyState
          title="ログインが必要です"
          description="フォロー中のユーザーのレビューを見るにはログインしてください。"
          action={
            <Button asChild>
              <Link href="/login?next=/reviews?tab=following">ログイン</Link>
            </Button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<MessageSquareText />}
          title="レビューがありません"
          description={tab === "following" ? "ユーザーをフォローすると、ここにレビューが表示されます。" : undefined}
        />
      ) : (
        <div className="space-y-4">
          {items.map((r) => (
            <ReviewCard key={r.id} review={r} viewerId={viewerId} />
          ))}
        </div>
      )}
      {tab !== "popular" && (
        <Pagination page={page} pageSize={pageSize} total={total} basePath="/reviews" params={{ tab: tab === "latest" ? undefined : tab, type }} />
      )}
    </div>
  );
}
