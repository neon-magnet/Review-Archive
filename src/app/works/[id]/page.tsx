import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Heart, MessageSquareText, Pencil, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeader } from "@/components/layout/page-header";
import { Pagination } from "@/components/layout/pagination";
import { WorkCover } from "@/components/works/work-cover";
import { WorkCard, WorkGrid } from "@/components/works/work-card";
import { MediaBadge } from "@/components/works/media-badge";
import { TagList } from "@/components/works/tag-list";
import { DeleteWorkButton } from "@/components/works/delete-work-button";
import { RatingStars } from "@/components/reviews/rating-stars";
import { ReviewCard } from "@/components/reviews/review-card";
import { ReviewSortSelect } from "@/components/reviews/review-sort-select";
import { RatingDistributionChart } from "@/components/stats/rating-distribution-chart";
import { LibraryControl } from "@/components/library/library-control";
import { getCurrentUser } from "@/lib/data/auth";
import { getRatingDistribution, getRelatedWorks, getWorkDetail } from "@/lib/data/works";
import { getMyReviewForWork, listReviews } from "@/lib/data/reviews";
import { getLibraryEntry } from "@/lib/data/library";
import { getMediaTypes } from "@/lib/data/media-types";
import { WORK_STATUS_LABELS, creatorRoleLabel, detailFieldsFor } from "@/lib/constants";
import { formatRating } from "@/lib/rating";
import { clampPage, firstParam, formatDate } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/works/[id]">): Promise<Metadata> {
  const { id } = await params;
  const work = await getWorkDetail(id);
  if (!work) return { title: "作品が見つかりません" };
  return { title: work.title, description: work.synopsis?.slice(0, 120) };
}

function formatDetailValue(value: unknown, unit?: string, type?: string): string {
  if (Array.isArray(value)) return value.join("、");
  if (type === "date" && typeof value === "string") return formatDate(value);
  return `${String(value)}${unit ? ` ${unit}` : ""}`;
}

export default async function WorkDetailPage({ params, searchParams }: PageProps<"/works/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const work = await getWorkDetail(id);
  if (!work) notFound();

  const sortParam = firstParam(sp.sort);
  const sort = sortParam === "rating_high" || sortParam === "rating_low" ? sortParam : "newest";
  const page = clampPage(firstParam(sp.page));

  const user = await getCurrentUser();
  const [mediaTypes, distribution, reviews, related, myReview, entry] = await Promise.all([
    getMediaTypes(),
    getRatingDistribution(work.id),
    listReviews({ workId: work.id, sort, page, pageSize: 10, viewerId: user?.id ?? null }),
    getRelatedWorks(work),
    user ? getMyReviewForWork(work.id, user.id) : null,
    user ? getLibraryEntry(user.id, work.id) : null,
  ]);
  const mediaType = mediaTypes.find((m) => m.code === work.media_type);
  const canEdit = !!user && (user.id === work.created_by || user.profile.role === "admin");

  const details = work.details as Record<string, unknown>;
  const detailRows = detailFieldsFor(work.media_type)
    .filter((f) => details[f.key] != null && details[f.key] !== "" && !(Array.isArray(details[f.key]) && (details[f.key] as unknown[]).length === 0))
    .map((f) => ({ label: f.label, value: formatDetailValue(details[f.key], f.unit, f.type) }));
  const externalIds = Object.entries((work.external_ids ?? {}) as Record<string, unknown>);

  const creatorsByRole = new Map<string, string[]>();
  for (const c of work.creators) creatorsByRole.set(c.role, [...(creatorsByRole.get(c.role) ?? []), c.name]);

  return (
    <div className="space-y-10">
      {/* ヒーロー */}
      <section className="relative">
        <div className="grid gap-6 md:grid-cols-[240px_1fr] lg:gap-10">
          <div className="mx-auto w-44 md:mx-0 md:w-full">
            <WorkCover title={work.title} mediaType={work.media_type} coverUrl={work.cover_url} size="lg" className="shadow-2xl shadow-primary/10" />
          </div>
          <div className="min-w-0 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <MediaBadge mediaType={work.media_type} />
                <Badge variant="outline">{WORK_STATUS_LABELS[work.status]}</Badge>
                {work.release_date && <span className="text-sm text-muted-foreground">{formatDate(work.release_date)}</span>}
              </div>
              <h1 className="text-2xl leading-tight font-bold sm:text-3xl">{work.title}</h1>
              {work.aliases.length > 0 && <p className="text-sm text-muted-foreground">{work.aliases.join(" / ")}</p>}
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-bold tabular-nums">{formatRating(work.stats.rating_avg)}</span>
                  <span className="text-sm text-muted-foreground">/ 5</span>
                </div>
                <RatingStars rating={work.stats.rating_avg} size="md" />
              </div>
              <dl className="flex gap-6 text-sm">
                <div>
                  <dt className="flex items-center gap-1 text-xs text-muted-foreground">
                    <MessageSquareText className="size-3" />
                    レビュー
                  </dt>
                  <dd className="text-lg font-semibold tabular-nums">{work.stats.review_count}</dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Users className="size-3" />
                    ライブラリ
                  </dt>
                  <dd className="text-lg font-semibold tabular-nums">{work.stats.library_count}</dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Heart className="size-3" />
                    お気に入り
                  </dt>
                  <dd className="text-lg font-semibold tabular-nums">{work.stats.favorite_count}</dd>
                </div>
              </dl>
            </div>

            <div className="grid max-w-md gap-2 sm:grid-cols-2">
              <LibraryControl
                workId={work.id}
                workTitle={work.title}
                entry={entry}
                progressUnit={mediaType?.progress_unit ?? null}
                isLoggedIn={!!user}
              />
              <Button asChild variant={myReview ? "outline" : "default"}>
                <Link href={user ? `/works/${work.id}/review` : `/login?next=/works/${work.id}/review`}>
                  <Pencil />
                  {myReview ? "レビューを編集" : "レビューを書く"}
                </Link>
              </Button>
            </div>

            {work.synopsis && <p className="max-w-3xl text-sm leading-relaxed whitespace-pre-wrap text-foreground/85">{work.synopsis}</p>}
            {work.tags.length > 0 && <TagList tags={work.tags} />}
          </div>
        </div>
      </section>

      <div className="grid gap-10 xl:grid-cols-[1fr_320px]">
        {/* レビュー */}
        <section className="min-w-0">
          <SectionHeader title={`レビュー (${reviews.total})`} action={<ReviewSortSelect value={sort} />} />
          {reviews.items.length === 0 ? (
            <EmptyState
              icon={<MessageSquareText />}
              title="まだレビューがありません"
              description="この作品の最初のレビューを書いてみませんか？"
              action={
                <Button asChild>
                  <Link href={user ? `/works/${work.id}/review` : `/login?next=/works/${work.id}/review`}>レビューを書く</Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {reviews.items.map((r) => (
                <ReviewCard key={r.id} review={r} viewerId={user?.id ?? null} showWork={false} />
              ))}
            </div>
          )}
          <Pagination
            page={reviews.page}
            pageSize={reviews.pageSize}
            total={reviews.total}
            basePath={`/works/${work.id}`}
            params={{ sort: sort === "newest" ? undefined : sort }}
          />
        </section>

        {/* サイド情報 */}
        <aside className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>作品情報</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-sm">
                {[...creatorsByRole.entries()].map(([role, names]) => (
                  <div key={role} className="contents">
                    <dt className="text-muted-foreground">{creatorRoleLabel(role)}</dt>
                    <dd>
                      {names.map((n, i) => (
                        <span key={n}>
                          {i > 0 && "、"}
                          <Link href={`/works?q=${encodeURIComponent(n)}`} className="hover:text-primary hover:underline">
                            {n}
                          </Link>
                        </span>
                      ))}
                    </dd>
                  </div>
                ))}
                {detailRows.map((row) => (
                  <div key={row.label} className="contents">
                    <dt className="text-muted-foreground">{row.label}</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
                <dt className="text-muted-foreground">公開日</dt>
                <dd>{formatDate(work.release_date)}</dd>
                <dt className="text-muted-foreground">状態</dt>
                <dd>{WORK_STATUS_LABELS[work.status]}</dd>
                {externalIds.map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="font-mono text-xs break-all">{String(v)}</dd>
                  </div>
                ))}
                <dt className="text-muted-foreground">登録</dt>
                <dd className="text-muted-foreground">
                  {formatDate(work.created_at)}
                  {work.creator && (
                    <>
                      {" ・ "}
                      <Link href={`/users/${work.creator.username}`} className="hover:underline">
                        @{work.creator.username}
                      </Link>
                    </>
                  )}
                </dd>
              </dl>
              {canEdit && (
                <div className="mt-4 flex gap-2 border-t pt-4">
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/works/${work.id}/edit`}>
                      <Pencil />
                      編集
                    </Link>
                  </Button>
                  <DeleteWorkButton workId={work.id} />
                </div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>評価分布</CardTitle>
            </CardHeader>
            <CardContent>
              <RatingDistributionChart data={distribution} />
            </CardContent>
          </Card>
        </aside>
      </div>

      {related.length > 0 && (
        <section>
          <SectionHeader title="関連する作品" />
          <WorkGrid>
            {related.map((w) => (
              <WorkCard key={w.id} work={w} />
            ))}
          </WorkGrid>
        </section>
      )}
    </div>
  );
}
