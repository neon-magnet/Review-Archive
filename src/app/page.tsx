import Link from "next/link";
import { ArrowRight, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeader } from "@/components/layout/page-header";
import { WorkCard, WorkGrid, WorkRow } from "@/components/works/work-card";
import { CompactRankingList } from "@/components/works/ranking-list";
import { TagList } from "@/components/works/tag-list";
import { ReviewCard } from "@/components/reviews/review-card";
import { UserAvatar } from "@/components/users/user-avatar";
import { FollowButton } from "@/components/users/follow-button";
import { ActivityList } from "@/components/library/activity-list";
import { getCurrentUser } from "@/lib/data/auth";
import { getPopularByCategory, getRankings, listCategories, listPopularTags, searchWorks } from "@/lib/data/works";
import { getHiddenUserIds, listReviews } from "@/lib/data/reviews";
import { getFollowingIds, suggestUsers } from "@/lib/data/profiles";
import { listActivity } from "@/lib/data/library";

function MoreLink({ href, label = "もっと見る" }: { href: string; label?: string }) {
  return (
    <Link href={href} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
      {label} <ArrowRight className="size-4" />
    </Link>
  );
}

export default async function HomePage() {
  const user = await getCurrentUser();
  const viewerId = user?.id ?? null;
  const [followingIds, hidden, categories] = await Promise.all([
    user ? getFollowingIds(user.id) : Promise.resolve([]),
    getHiddenUserIds(viewerId),
    listCategories(),
  ]);
  const [trending, overall, highRated, newest, latestReviews, popularReviews, followingActivity, byCategory, tags, suggestions] =
    await Promise.all([
      getRankings({ kind: "trending", limit: 10 }),
      getRankings({ kind: "overall", limit: 5 }),
      getRankings({ kind: "high_rated", limit: 5 }),
      searchWorks({ sort: "newest", pageSize: 12 }),
      listReviews({ sort: "newest", pageSize: 4, viewerId }),
      listReviews({ sort: "popular", pageSize: 4, viewerId }),
      user && followingIds.length ? listActivity({ userIds: followingIds, limit: 8, excludeUserIds: hidden }) : Promise.resolve(null),
      getPopularByCategory(categories, 6),
      listPopularTags(20),
      suggestUsers(viewerId, 5),
    ]);

  return (
    <div className="grid gap-10 xl:grid-cols-[1fr_300px]">
      <div className="min-w-0 space-y-10">
        {/* 1. ヒーロー / 検索 */}
        <section className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/20 via-card to-card p-6 sm:p-10">
          <Sparkles className="absolute top-6 right-6 size-24 text-primary/10" aria-hidden />
          <p className="text-sm font-medium text-primary">Review Archive</p>
          <h1 className="mt-2 text-2xl leading-tight font-bold sm:text-4xl">
            {user ? `おかえりなさい、${user.profile.display_name}さん` : "好きな作品を記録する。評価する。誰かの感想に出会う。"}
          </h1>
          <p className="mt-3 max-w-xl text-sm text-muted-foreground sm:text-base">
            漫画・アニメ・映画・ゲーム・小説を一つのライブラリで管理し、レビューを通じて作品好きとつながるコミュニティです。
          </p>
          <form action="/explore" role="search" className="mt-6 flex max-w-xl gap-2">
            <Input name="q" type="search" placeholder="作品名・別名・タグで検索" aria-label="作品を検索" maxLength={100} className="bg-background" />
            <Button type="submit">
              <Search />
              検索
            </Button>
          </form>
          {!user && (
            <div className="mt-4 flex flex-wrap gap-3">
              <Button asChild>
                <Link href="/register">無料ではじめる</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/login">ログイン</Link>
              </Button>
            </div>
          )}
        </section>

        {/* 2. カテゴリ */}
        <nav aria-label="カテゴリ" className="flex gap-2 overflow-x-auto pb-1">
          {categories.map((c) => (
            <Button key={c.code} asChild variant="secondary" size="sm" className="shrink-0 rounded-full">
              <Link href={`/explore?category=${c.code}`}>{c.name}</Link>
            </Button>
          ))}
        </nav>

        {/* 3. 急上昇 */}
        <section>
          <SectionHeader title="急上昇の作品" action={<MoreLink href="/rankings?kind=trending" />} />
          {trending.length ? (
            <WorkGrid>
              {trending.map((w) => (
                <WorkCard key={w.id} work={w} />
              ))}
            </WorkGrid>
          ) : (
            <p className="text-sm text-muted-foreground">直近の活動がまだありません</p>
          )}
        </section>

        {/* 4. フォロー中の活動（ログイン時） */}
        {user && (
          <section>
            <SectionHeader title="フォロー中のユーザーの活動" action={<MoreLink href="/feed" />} />
            {followingActivity && followingActivity.length ? (
              <ActivityList items={followingActivity} categories={categories} />
            ) : (
              <EmptyState
                title="フォロー中のユーザーの活動はまだありません"
                description="気になるレビュアーをフォローすると、ここに最新の活動が表示されます。"
                className="py-8"
              />
            )}
          </section>
        )}

        {/* 5. 新着レビュー */}
        <section>
          <SectionHeader title="新着レビュー" action={<MoreLink href="/reviews" />} />
          <div className="grid gap-4 lg:grid-cols-2">
            {latestReviews.items.map((r) => (
              <ReviewCard key={r.id} review={r} viewerId={viewerId} />
            ))}
          </div>
        </section>

        {/* 6. 人気のレビュー */}
        <section>
          <SectionHeader title="人気のレビュー" action={<MoreLink href="/reviews?sort=popular" />} />
          <div className="grid gap-4 lg:grid-cols-2">
            {popularReviews.items.map((r) => (
              <ReviewCard key={r.id} review={r} viewerId={viewerId} />
            ))}
          </div>
        </section>

        {/* 7. カテゴリ別人気作品 */}
        {byCategory.map(({ category, works }) => (
          <section key={category.code}>
            <SectionHeader title={`人気の${category.name}`} action={<MoreLink href={`/explore?category=${category.code}`} />} />
            <WorkRow works={works} />
          </section>
        ))}

        {/* 8. 新着作品 */}
        <section>
          <SectionHeader title="新しく公開された作品" action={<MoreLink href="/explore?sort=newest" />} />
          <WorkRow works={newest.items} />
        </section>
      </div>

      <aside className="space-y-8">
        {/* 9. ランキング */}
        <section className="rounded-xl border bg-card p-4">
          <SectionHeader title="総合ランキング" action={<MoreLink href="/rankings" label="すべて" />} />
          {overall.length ? <CompactRankingList items={overall} /> : <p className="text-sm text-muted-foreground">対象作品がありません</p>}
        </section>
        <section className="rounded-xl border bg-card p-4">
          <SectionHeader title="高評価ランキング" action={<MoreLink href="/rankings?kind=high_rated" label="すべて" />} />
          {highRated.length ? <CompactRankingList items={highRated} kind="high_rated" /> : <p className="text-sm text-muted-foreground">対象作品がありません</p>}
        </section>
        {/* 10. 人気タグ・おすすめユーザー */}
        <section className="rounded-xl border bg-card p-4">
          <SectionHeader title="人気のタグ" />
          <TagList tags={tags} basePath="/explore" />
        </section>
        {suggestions.length > 0 && (
          <section className="rounded-xl border bg-card p-4">
            <SectionHeader title="おすすめのレビュアー" />
            <ul className="space-y-3">
              {suggestions.map((u) => (
                <li key={u.id} className="flex items-center gap-3">
                  <Link href={`/users/${u.username}`} className="flex min-w-0 flex-1 items-center gap-2 hover:text-primary">
                    <UserAvatar user={u} className="size-8" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{u.display_name}</span>
                      <span className="block text-xs text-muted-foreground">最近のレビュー {u.review_count} 件</span>
                    </span>
                  </Link>
                  {user && <FollowButton userId={u.id} following={false} isLoggedIn size="sm" />}
                </li>
              ))}
            </ul>
          </section>
        )}
      </aside>
    </div>
  );
}
