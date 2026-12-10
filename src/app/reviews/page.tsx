import type { Metadata } from "next";
import Link from "next/link";
import { MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Pagination } from "@/components/layout/pagination";
import { ParamSelect } from "@/components/layout/param-select";
import { TabLinks, buildHref } from "@/components/layout/tab-links";
import { ReviewCard } from "@/components/reviews/review-card";
import { getCurrentUser } from "@/lib/data/auth";
import { listLikedReviews, listReviews } from "@/lib/data/reviews";
import { getFollowingIds } from "@/lib/data/profiles";
import { listCategories } from "@/lib/data/works";
import { REVIEW_SORTS, type ReviewSort } from "@/lib/constants";
import { clampPage, firstParam } from "@/lib/utils";

export const metadata: Metadata = { title: "レビュー" };

const TABS = { all: "すべて", following: "フォロー中", liked: "いいねしたレビュー", mine: "自分のレビュー" } as const;
type Tab = keyof typeof TABS;

export default async function ReviewsPage({ searchParams }: PageProps<"/reviews">) {
  const sp = await searchParams;
  const tabParam = firstParam(sp.tab);
  const tab: Tab = tabParam && tabParam in TABS ? (tabParam as Tab) : "all";
  const sortParam = firstParam(sp.sort);
  const sort: ReviewSort = sortParam && sortParam in REVIEW_SORTS ? (sortParam as ReviewSort) : "newest";
  const category = firstParam(sp.category) || undefined;
  const page = clampPage(firstParam(sp.page));
  const [user, categories] = await Promise.all([getCurrentUser(), listCategories()]);
  const viewerId = user?.id ?? null;
  const needsLogin = tab !== "all" && !user;

  const result = needsLogin
    ? null
    : tab === "liked"
      ? await listLikedReviews(user!.id, page)
      : tab === "following"
        ? await listReviews({ userIds: await getFollowingIds(user!.id), category, sort, page, viewerId })
        : tab === "mine"
          ? await listReviews({ userId: user!.id, includeUnpublished: true, category, sort, page, viewerId })
          : await listReviews({ category, sort, page, viewerId });

  const base = { tab: tab === "all" ? undefined : tab, category, sort: sort === "newest" ? undefined : sort };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="レビュー" description="コミュニティの感想を読んでみましょう" />
      <TabLinks
        label="レビューの種類"
        className="mb-4"
        items={(Object.keys(TABS) as Tab[]).map((t) => ({
          href: buildHref("/reviews", { tab: t === "all" ? undefined : t }),
          label: TABS[t],
          active: t === tab,
        }))}
      />
      {tab !== "liked" && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <div className="flex flex-1 gap-2 overflow-x-auto pb-1">
            {[{ code: "", name: "すべて" }, ...categories].map((m) => (
              <Button key={m.code || "all"} asChild size="sm" variant={(category ?? "") === m.code ? "default" : "secondary"} className="shrink-0 rounded-full">
                <Link href={buildHref("/reviews", { ...base, category: m.code || undefined })}>{m.name}</Link>
              </Button>
            ))}
          </div>
          <ParamSelect param="sort" value={sort} defaultValue="newest" options={REVIEW_SORTS} label="レビューの並び替え" />
        </div>
      )}

      {needsLogin ? (
        <EmptyState
          title="ログインが必要です"
          description="このタブを表示するにはログインしてください。"
          action={
            <Button asChild>
              <Link href={`/login?next=${encodeURIComponent(`/reviews?tab=${tab}`)}`}>ログイン</Link>
            </Button>
          }
        />
      ) : result!.items.length === 0 ? (
        <EmptyState
          icon={<MessageSquareText />}
          title="レビューがありません"
          description={
            tab === "following"
              ? "ユーザーをフォローすると、ここにレビューが表示されます。"
              : tab === "liked"
                ? "いいねしたレビューがここに表示されます。"
                : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {result!.items.map((r) => (
            <ReviewCard key={r.id} review={r} viewerId={viewerId} />
          ))}
        </div>
      )}
      {result && <Pagination page={result.page} pageSize={result.pageSize} total={result.total} basePath="/reviews" params={base} />}
    </div>
  );
}
