import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Link2, Lock, Settings, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/layout/pagination";
import { SectionHeader } from "@/components/layout/page-header";
import { TabLinks, buildHref } from "@/components/layout/tab-links";
import { ReviewCard } from "@/components/reviews/review-card";
import { ScoreDisplay } from "@/components/reviews/score";
import { FollowButton } from "@/components/users/follow-button";
import { UserActionsMenu } from "@/components/users/user-actions-menu";
import { UserAvatar } from "@/components/users/user-avatar";
import { UserList } from "@/components/users/user-list";
import { WorkCard, WorkGrid, WorkRow } from "@/components/works/work-card";
import { getCurrentUser } from "@/lib/data/auth";
import { getProfile, getProfileCounts, getProfileDetails, getRelationship, listFollowers, listFollowing } from "@/lib/data/profiles";
import { listLikedReviews, listReviews } from "@/lib/data/reviews";
import { listFavorites, listLibrary } from "@/lib/data/library";
import { listCategories } from "@/lib/data/works";
import { libraryStatusLabel } from "@/lib/constants";
import { formatScore } from "@/lib/rating";
import { isSafeUrl } from "@/lib/markdown";
import { clampPage, firstParam, formatDate } from "@/lib/utils";

const TABS = {
  overview: "概要",
  reviews: "レビュー",
  library: "ライブラリ",
  liked: "いいね",
  followers: "フォロワー",
  following: "フォロー中",
} as const;
type Tab = keyof typeof TABS;

export async function generateMetadata({ params }: PageProps<"/users/[id]">): Promise<Metadata> {
  const { id } = await params;
  const profile = await getProfile(decodeURIComponent(id));
  if (!profile) return { title: "ユーザーが見つかりません" };
  return { title: `${profile.display_name} (@${profile.username})`, robots: profile.is_public ? undefined : { index: false } };
}

export default async function UserProfilePage({ params, searchParams }: PageProps<"/users/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const profile = await getProfile(decodeURIComponent(id));
  if (!profile) notFound();

  const tabParam = firstParam(sp.tab);
  const tab: Tab = tabParam && tabParam in TABS ? (tabParam as Tab) : "overview";
  const page = clampPage(firstParam(sp.page));
  const viewer = await getCurrentUser();
  const isMe = viewer?.id === profile.id;
  const [details, counts, relation, categories] = await Promise.all([
    getProfileDetails(profile.id),
    getProfileCounts(profile.id),
    viewer && !isMe ? getRelationship(viewer.id, profile.id) : Promise.resolve(null),
    listCategories(),
  ]);
  // 非公開プロフィール: 本人・管理者以外は名前とアイコン以外を表示しない（DB 側でも RLS で遮断）
  const canView = details.canView;
  const base = `/users/${profile.username}`;
  const viewerId = viewer?.id ?? null;

  let content: React.ReactNode = null;
  if (!canView) {
    content = (
      <EmptyState
        icon={<Lock />}
        title={relation?.isBlocking ? "このユーザーをブロックしています" : "このプロフィールは非公開です"}
        description={relation?.isBlocking ? "ブロックを解除すると内容を表示できます。" : "レビューやライブラリは本人のみ閲覧できます。"}
      />
    );
  } else if (tab === "overview") {
    const [favorites, recent] = await Promise.all([
      listFavorites(profile.id, 12),
      listReviews({ userId: profile.id, pageSize: 4, viewerId }),
    ]);
    content = (
      <div className="space-y-8">
        <section>
          <SectionHeader title="お気に入りの作品" />
          <WorkRow works={favorites} emptyText="お気に入りの作品はまだありません" />
        </section>
        <section>
          <SectionHeader
            title="最近のレビュー"
            action={
              <Link href={buildHref(base, { tab: "reviews" })} className="text-sm text-muted-foreground hover:text-foreground">
                すべて見る
              </Link>
            }
          />
          {recent.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">まだレビューがありません</p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {recent.items.map((r) => (
                <ReviewCard key={r.id} review={r} viewerId={viewerId} />
              ))}
            </div>
          )}
        </section>
      </div>
    );
  } else if (tab === "reviews") {
    const reviews = await listReviews({ userId: profile.id, includeUnpublished: isMe, page, viewerId });
    content =
      reviews.items.length === 0 ? (
        <EmptyState title="まだレビューがありません" />
      ) : (
        <>
          <div className="space-y-4">
            {reviews.items.map((r) => (
              <ReviewCard key={r.id} review={r} viewerId={viewerId} />
            ))}
          </div>
          <Pagination page={reviews.page} pageSize={reviews.pageSize} total={reviews.total} basePath={base} params={{ tab: "reviews" }} />
        </>
      );
  } else if (tab === "library") {
    const library = await listLibrary(profile.id, { page, isSelf: isMe });
    content =
      library.items.length === 0 ? (
        <EmptyState title="ライブラリに作品がありません" />
      ) : (
        <>
          <WorkGrid>
            {library.items.map((e) => (
              <WorkCard
                key={e.id}
                work={e.work}
                footer={
                  <div className="flex items-center justify-between gap-1">
                    <Badge variant="secondary">{libraryStatusLabel(e.status, e.work.category, categories)}</Badge>
                    {e.my_score != null && <ScoreDisplay score={e.my_score} digits={0} size="xs" />}
                  </div>
                }
              />
            ))}
          </WorkGrid>
          <Pagination page={library.page} pageSize={library.pageSize} total={library.total} basePath={base} params={{ tab: "library" }} />
        </>
      );
  } else if (tab === "liked") {
    const liked = await listLikedReviews(profile.id, page, undefined, viewerId);
    content =
      liked.items.length === 0 ? (
        <EmptyState title="いいねしたレビューはありません" />
      ) : (
        <>
          <div className="space-y-4">
            {liked.items.map((r) => (
              <ReviewCard key={r.id} review={r} viewerId={viewerId} />
            ))}
          </div>
          <Pagination page={liked.page} pageSize={liked.pageSize} total={liked.total} basePath={base} params={{ tab: "liked" }} />
        </>
      );
  } else {
    const users = tab === "followers" ? await listFollowers(profile.id) : await listFollowing(profile.id);
    content =
      users.length === 0 ? (
        <EmptyState title={tab === "followers" ? "フォロワーはいません" : "フォロー中のユーザーはいません"} />
      ) : (
        <UserList users={users} />
      );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="flex flex-col gap-5 rounded-2xl border bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:flex-row sm:items-start sm:p-8">
        <UserAvatar user={profile} className="size-20 text-2xl sm:size-24" />
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-bold">
                {profile.display_name}
                {!profile.is_public && <Lock className="size-4 text-muted-foreground" aria-label="非公開プロフィール" />}
              </h1>
              <p className="text-sm text-muted-foreground">
                @{profile.username}
                {relation?.isFollowedBy && <Badge variant="secondary" className="ml-2">フォローされています</Badge>}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {isMe ? (
                <Button asChild variant="outline">
                  <Link href="/settings">
                    <Settings />
                    プロフィールを編集
                  </Link>
                </Button>
              ) : (
                <>
                  {!relation?.isBlocking && canView && (
                    <FollowButton userId={profile.id} following={relation?.isFollowing ?? false} isLoggedIn={!!viewer} />
                  )}
                  {viewer && relation && (
                    <UserActionsMenu userId={profile.id} displayName={profile.display_name} isBlocking={relation.isBlocking} isMuting={relation.isMuting} />
                  )}
                </>
              )}
            </div>
          </div>
          {profile.suspended_at && (
            <p className="flex items-center gap-1 text-sm text-destructive">
              <ShieldAlert className="size-4" />
              このアカウントは利用停止中です
            </p>
          )}
          {canView && details.bio && <p className="text-sm whitespace-pre-wrap">{details.bio}</p>}
          {canView && (
            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
              {details.website && isSafeUrl(details.website) && (
                <a href={details.website} target="_blank" rel="noopener noreferrer nofollow ugc" className="flex items-center gap-1 hover:text-foreground">
                  <Link2 className="size-3.5" />
                  {details.website.replace(/^https?:\/\//, "")}
                </a>
              )}
              <span className="flex items-center gap-1">
                <CalendarDays className="size-3.5" />
                {formatDate(profile.created_at)} から利用
              </span>
            </div>
          )}
          {canView && (
            <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {[
                ["レビュー", counts.reviews],
                ["平均評価", formatScore(counts.avg_score)],
                ["ライブラリ", counts.library],
                ["完了", counts.completed],
                ["フォロー", counts.following],
                ["フォロワー", counts.followers],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="text-lg font-bold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </section>

      {canView && (
        <TabLinks
          label="プロフィールのタブ"
          items={(Object.keys(TABS) as Tab[]).map((t) => ({
            href: buildHref(base, { tab: t === "overview" ? undefined : t }),
            label: TABS[t],
            active: t === tab,
          }))}
        />
      )}
      {content}
    </div>
  );
}
