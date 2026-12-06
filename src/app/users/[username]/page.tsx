import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Link2, Lock, Settings } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/layout/pagination";
import { TabLinks, buildHref } from "@/components/layout/tab-links";
import { ReviewCard } from "@/components/reviews/review-card";
import { FollowButton } from "@/components/users/follow-button";
import { UserAvatar } from "@/components/users/user-avatar";
import { UserList } from "@/components/users/user-list";
import { WorkCard, WorkGrid } from "@/components/works/work-card";
import { getCurrentUser } from "@/lib/data/auth";
import { getProfileByUsername, getProfileCounts, isFollowing, listFollowers, listFollowing } from "@/lib/data/profiles";
import { listReviews } from "@/lib/data/reviews";
import { listLibrary } from "@/lib/data/library";
import { LIBRARY_STATUS_SHORT } from "@/lib/constants";
import { clampPage, firstParam, formatDate } from "@/lib/utils";

const TABS = { reviews: "レビュー", library: "ライブラリ", followers: "フォロワー", following: "フォロー中" } as const;
type Tab = keyof typeof TABS;

export async function generateMetadata({ params }: PageProps<"/users/[username]">): Promise<Metadata> {
  const { username } = await params;
  const profile = await getProfileByUsername(username);
  if (!profile) return { title: "ユーザーが見つかりません" };
  return { title: `${profile.display_name} (@${profile.username})`, description: profile.bio ?? undefined };
}

export default async function UserProfilePage({ params, searchParams }: PageProps<"/users/[username]">) {
  const [{ username }, sp] = await Promise.all([params, searchParams]);
  const profile = await getProfileByUsername(username);
  if (!profile) notFound();

  const tabParam = firstParam(sp.tab);
  const tab: Tab = tabParam && tabParam in TABS ? (tabParam as Tab) : "reviews";
  const page = clampPage(firstParam(sp.page));

  const viewer = await getCurrentUser();
  const isMe = viewer?.id === profile.id;
  const canSeeLibrary = isMe || profile.is_library_public;
  const [counts, followingThem] = await Promise.all([
    getProfileCounts(profile.id),
    viewer && !isMe ? isFollowing(viewer.id, profile.id) : false,
  ]);

  const base = `/users/${profile.username}`;
  let content: React.ReactNode;
  if (tab === "reviews") {
    const reviews = await listReviews({ userId: profile.id, page, viewerId: viewer?.id ?? null });
    content =
      reviews.items.length === 0 ? (
        <EmptyState title="まだレビューがありません" />
      ) : (
        <>
          <div className="space-y-4">
            {reviews.items.map((r) => (
              <ReviewCard key={r.id} review={r} viewerId={viewer?.id ?? null} />
            ))}
          </div>
          <Pagination page={reviews.page} pageSize={reviews.pageSize} total={reviews.total} basePath={base} params={{}} />
        </>
      );
  } else if (tab === "library") {
    if (!canSeeLibrary) {
      content = <EmptyState icon={<Lock />} title="ライブラリは非公開です" />;
    } else {
      const library = await listLibrary({ userId: profile.id, pageSize: 60 });
      content =
        library.items.length === 0 ? (
          <EmptyState title="ライブラリに作品がありません" />
        ) : (
          <WorkGrid>
            {library.items.map((e) => (
              <WorkCard key={e.work_id} work={e.work} footer={<Badge variant="secondary">{LIBRARY_STATUS_SHORT[e.status]}</Badge>} />
            ))}
          </WorkGrid>
        );
    }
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
              <h1 className="text-2xl font-bold">{profile.display_name}</h1>
              <p className="text-sm text-muted-foreground">@{profile.username}</p>
            </div>
            {isMe ? (
              <Button asChild variant="outline">
                <Link href="/settings">
                  <Settings />
                  プロフィールを編集
                </Link>
              </Button>
            ) : (
              <FollowButton userId={profile.id} following={followingThem} isLoggedIn={!!viewer} />
            )}
          </div>
          {profile.bio && <p className="text-sm whitespace-pre-wrap">{profile.bio}</p>}
          <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
            {profile.website && (
              <a href={profile.website} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-1 hover:text-foreground">
                <Link2 className="size-3.5" />
                {profile.website.replace(/^https?:\/\//, "")}
              </a>
            )}
            <span className="flex items-center gap-1">
              <CalendarDays className="size-3.5" />
              {formatDate(profile.created_at)} から利用
            </span>
          </div>
          <dl className="flex gap-6 text-sm">
            {[
              ["レビュー", counts.reviews],
              ["ライブラリ", canSeeLibrary ? counts.library : "—"],
              ["フォロー", counts.following],
              ["フォロワー", counts.followers],
            ].map(([label, value]) => (
              <div key={label}>
                <dd className="text-lg font-bold tabular-nums">{value}</dd>
                <dt className="text-xs text-muted-foreground">{label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <TabLinks
        label="プロフィールのタブ"
        items={(Object.keys(TABS) as Tab[]).map((t) => ({
          href: buildHref(base, { tab: t === "reviews" ? undefined : t }),
          label: TABS[t],
          active: t === tab,
        }))}
      />
      {content}
    </div>
  );
}
