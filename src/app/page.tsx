import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeader } from "@/components/layout/page-header";
import { WorkCard, WorkGrid } from "@/components/works/work-card";
import { CompactRankingList } from "@/components/works/ranking-list";
import { TagList } from "@/components/works/tag-list";
import { ReviewCard } from "@/components/reviews/review-card";
import { getCurrentUser } from "@/lib/data/auth";
import { getLatestWorks, getPopularTags, getTrendingWorks } from "@/lib/data/works";
import { listReviews } from "@/lib/data/reviews";
import { getRankings } from "@/lib/data/stats";
import { getFollowingIds } from "@/lib/data/profiles";
import { getMediaTypes } from "@/lib/data/media-types";

export default async function HomePage() {
  const user = await getCurrentUser();
  const followingIds = user ? await getFollowingIds(user.id) : [];
  const [trending, latest, latestReviews, followingReviews, ranking, tags, mediaTypes] = await Promise.all([
    getTrendingWorks(10),
    getLatestWorks(10),
    listReviews({ pageSize: 6, viewerId: user?.id ?? null }),
    user && followingIds.length ? listReviews({ userIds: followingIds, pageSize: 4, viewerId: user.id }) : null,
    getRankings({ minReviews: 2, limit: 5 }),
    getPopularTags(16),
    getMediaTypes(),
  ]);

  return (
    <div className="grid gap-10 xl:grid-cols-[1fr_300px]">
      <div className="min-w-0 space-y-10">
        {!user && (
          <section className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/20 via-card to-card p-6 sm:p-10">
            <Sparkles className="absolute top-6 right-6 size-24 text-primary/10" />
            <p className="text-sm font-medium text-primary">Review Archive</p>
            <h1 className="mt-2 text-2xl leading-tight font-bold sm:text-4xl">
              好きな作品を記録する。評価する。
              <br />
              誰かの感想に出会う。
            </h1>
            <p className="mt-3 max-w-xl text-sm text-muted-foreground sm:text-base">
              漫画・アニメ・映画・ゲーム・小説を一つのライブラリで管理し、レビューを通じて作品好きとつながるコミュニティです。
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/signup">無料ではじめる</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/works">作品を探す</Link>
              </Button>
            </div>
          </section>
        )}

        <nav aria-label="ジャンル" className="flex gap-2 overflow-x-auto pb-1">
          {mediaTypes.map((m) => (
            <Button key={m.code} asChild variant="secondary" size="sm" className="rounded-full">
              <Link href={`/works?type=${m.code}`}>{m.name}</Link>
            </Button>
          ))}
        </nav>

        <section>
          <SectionHeader
            title="注目の作品"
            action={
              <Link href="/works?sort=popular" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                もっと見る <ArrowRight className="size-4" />
              </Link>
            }
          />
          <WorkGrid>
            {trending.map((w) => (
              <WorkCard key={w.id} work={w} />
            ))}
          </WorkGrid>
        </section>

        {followingReviews && followingReviews.items.length > 0 && (
          <section>
            <SectionHeader
              title="フォロー中のユーザーのレビュー"
              action={
                <Link href="/following" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                  タイムライン <ArrowRight className="size-4" />
                </Link>
              }
            />
            <div className="grid gap-4 md:grid-cols-2">
              {followingReviews.items.map((r) => (
                <ReviewCard key={r.id} review={r} viewerId={user?.id ?? null} />
              ))}
            </div>
          </section>
        )}

        <section>
          <SectionHeader
            title="最新のレビュー"
            action={
              <Link href="/reviews" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                すべて見る <ArrowRight className="size-4" />
              </Link>
            }
          />
          {latestReviews.items.length === 0 ? (
            <EmptyState title="まだレビューがありません" description="最初のレビューを投稿してみましょう。" />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {latestReviews.items.map((r) => (
                <ReviewCard key={r.id} review={r} viewerId={user?.id ?? null} />
              ))}
            </div>
          )}
        </section>

        <section>
          <SectionHeader
            title="新着作品"
            action={
              <Link href="/works" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                もっと見る <ArrowRight className="size-4" />
              </Link>
            }
          />
          <WorkGrid>
            {latest.map((w) => (
              <WorkCard key={w.id} work={w} />
            ))}
          </WorkGrid>
        </section>
      </div>

      <aside className="space-y-6">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>総合ランキング</CardTitle>
            <Link href="/rankings" className="text-xs text-muted-foreground hover:text-foreground">
              すべて
            </Link>
          </CardHeader>
          <CardContent>
            {ranking.length ? <CompactRankingList items={ranking} /> : <p className="text-sm text-muted-foreground">データがありません</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>人気のタグ</CardTitle>
          </CardHeader>
          <CardContent>
            <TagList tags={tags} />
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}
