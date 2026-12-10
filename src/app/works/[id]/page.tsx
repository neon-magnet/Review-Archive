import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ExternalLink, GitFork, Heart, History, MessageSquareText, Pencil, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeader } from "@/components/layout/page-header";
import { Pagination } from "@/components/layout/pagination";
import { ParamSelect } from "@/components/layout/param-select";
import { WorkCover } from "@/components/works/work-cover";
import { WorkCard, WorkGrid } from "@/components/works/work-card";
import { CategoryBadge, ExternalSourceBadge, SampleBadge } from "@/components/works/badges";
import { TagList } from "@/components/works/tag-list";
import { DeleteWorkButton } from "@/components/works/delete-work-button";
import { FranchiseSection } from "@/components/works/franchise-section";
import { ReviewCard } from "@/components/reviews/review-card";
import { ScoreBar, ScoreDisplay } from "@/components/reviews/score";
import { ReportButton } from "@/components/reviews/report-button";
import { ScoreDistributionChart } from "@/components/stats/stats-charts";
import { LibraryControl } from "@/components/library/library-control";
import { getCurrentUser } from "@/lib/data/auth";
import { getRelatedWorks, getWork, getWorkAspectAverages, getWorkRedirect, getWorkScoreDistribution, listCategories } from "@/lib/data/works";
import { getMyReviewId, listReviews } from "@/lib/data/reviews";
import { getLibraryItem } from "@/lib/data/library";
import { getWorkFranchise } from "@/lib/data/franchise";
import { REVIEW_SORTS, WORK_STATUS_LABELS, creatorRoleLabel, detailFieldsFor, type ReviewSort } from "@/lib/constants";
import { EXTERNAL_SOURCE_LABELS, type ExternalSource } from "@/lib/external/types";
import { REVIEW_ASPECTS } from "@/lib/rating";
import { clampPage, firstParam, formatDate } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/works/[id]">): Promise<Metadata> {
  const { id } = await params;
  const work = await getWork(id);
  if (!work) return { title: "作品が見つかりません" };
  const description = work.description?.slice(0, 120);
  // 外部サービスの画像 URL（http(s)）のみ OG 画像に使う
  const image = work.cover_image_url && /^https?:\/\//.test(work.cover_image_url) ? work.cover_image_url : undefined;
  return {
    title: work.title,
    description,
    alternates: { canonical: `/works/${work.id}` },
    openGraph: { type: "article", title: work.title, description, images: image ? [{ url: image, alt: work.title }] : undefined },
  };
}

function formatDetailValue(value: unknown, field: ReturnType<typeof detailFieldsFor>[number]): string {
  if (Array.isArray(value)) return value.join("、");
  if (field.type === "date" && typeof value === "string") return formatDate(value);
  if (field.type === "select" && field.options) return field.options[String(value)] ?? String(value);
  return `${String(value)}${field.unit ? ` ${field.unit}` : ""}`;
}

export default async function WorkDetailPage({ params, searchParams }: PageProps<"/works/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const work = await getWork(id);
  if (!work) {
    // 重複統合された作品の旧 URL は統合先へ転送する
    const target = await getWorkRedirect(id);
    if (target) permanentRedirect(`/works/${target}`);
    notFound();
  }

  const sortParam = firstParam(sp.sort);
  const sort: ReviewSort = sortParam && sortParam in REVIEW_SORTS ? (sortParam as ReviewSort) : "newest";
  const page = clampPage(firstParam(sp.page));

  const user = await getCurrentUser();
  const [categories, distribution, aspects, reviews, related, myReview, library, franchise] = await Promise.all([
    listCategories(),
    getWorkScoreDistribution(work.id),
    getWorkAspectAverages(work.id),
    listReviews({ workId: work.id, sort, page, pageSize: 10, viewerId: user?.id ?? null }),
    getRelatedWorks(work),
    user ? getMyReviewId(user.id, work.id) : null,
    user ? getLibraryItem(user.id, work.id) : null,
    getWorkFranchise(work.id),
  ]);
  const canEdit = !!user && (user.id === work.created_by || user.isAdmin);
  const reviewHref = myReview ? `/reviews/${myReview.id}/edit` : `/reviews/new?work=${work.id}`;

  const metadata = (work.metadata ?? {}) as Record<string, unknown>;
  const detailRows = detailFieldsFor(work.category)
    .filter((f) => {
      const v = metadata[f.key];
      return v != null && v !== "" && !(Array.isArray(v) && v.length === 0);
    })
    .map((f) => ({ label: f.label, value: formatDetailValue(metadata[f.key], f) }));

  const creatorsByRole = new Map<string, string[]>();
  for (const c of work.creators) creatorsByRole.set(c.role, [...(creatorsByRole.get(c.role) ?? []), c.name]);

  return (
    <div className="space-y-10">
      {work.is_sample && (
        <p className="rounded-md border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-sm text-amber-200">
          この作品は開発用のサンプルデータ（架空の作品）です。実在の作品ではありません。
        </p>
      )}
      <section>
        <div className="grid gap-6 md:grid-cols-[240px_1fr] lg:gap-10">
          <div className="mx-auto w-44 md:mx-0 md:w-full">
            <WorkCover title={work.title} category={work.category} coverUrl={work.cover_image_url} size="lg" className="shadow-2xl shadow-primary/10" />
          </div>
          <div className="min-w-0 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <CategoryBadge category={work.category} />
                <Badge variant="outline">{WORK_STATUS_LABELS[work.status]}</Badge>
                {work.is_sample && <SampleBadge />}
                {work.external_source && <ExternalSourceBadge source={work.external_source} />}
                {work.release_date && <span className="text-sm text-muted-foreground">{formatDate(work.release_date)}</span>}
              </div>
              <h1 className="text-2xl leading-tight font-bold sm:text-3xl">{work.title}</h1>
              {work.original_title && <p className="text-sm text-muted-foreground">原題: {work.original_title}</p>}
              {work.aliases.length > 0 && <p className="text-sm text-muted-foreground">{work.aliases.join(" / ")}</p>}
              {work.genres.length > 0 && (
                <ul className="flex flex-wrap gap-1.5" aria-label="ジャンル">
                  {work.genres.map((g) => (
                    <li key={g.id}>
                      <Link href={`/explore?genre=${g.slug}`} className="rounded-full border px-2.5 py-0.5 text-xs hover:bg-accent">
                        {g.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <div>
                <p className="text-xs text-muted-foreground">平均評価</p>
                <ScoreDisplay score={work.stats.score_avg} size="xl" label="平均評価" />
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
                category={work.category}
                categories={categories}
                item={library?.item ?? null}
                isFavorite={library?.isFavorite ?? false}
                note={library?.note ?? null}
                isLoggedIn={!!user}
              />
              <Button asChild variant={myReview ? "outline" : "default"}>
                <Link href={user ? reviewHref : `/login?next=${encodeURIComponent(reviewHref)}`}>
                  <Pencil />
                  {myReview ? (myReview.status === "draft" ? "下書きを編集" : "レビューを編集") : "レビューを書く"}
                </Link>
              </Button>
            </div>

            {work.description && <p className="max-w-3xl text-sm leading-relaxed whitespace-pre-wrap text-foreground/85">{work.description}</p>}
            {work.tags.length > 0 && <TagList tags={work.tags} />}
          </div>
        </div>
      </section>

      <FranchiseSection workId={work.id} franchise={franchise} categories={categories} />

      <div className="grid gap-10 xl:grid-cols-[1fr_320px]">
        <section className="min-w-0">
          <SectionHeader
            title={`レビュー (${reviews.total})`}
            action={<ParamSelect param="sort" value={sort} defaultValue="newest" options={REVIEW_SORTS} label="レビューの並び替え" />}
          />
          {reviews.items.length === 0 ? (
            <EmptyState
              icon={<MessageSquareText />}
              title="まだレビューがありません"
              description="この作品の最初のレビューを書いてみませんか？"
              action={
                <Button asChild>
                  <Link href={user ? reviewHref : `/login?next=${encodeURIComponent(reviewHref)}`}>レビューを書く</Link>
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
                          <Link href={`/explore?creator=${encodeURIComponent(n)}`} className="hover:text-primary hover:underline">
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
              {work.external_source && (
                <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">
                  作品情報の出典:{" "}
                  {work.external_url ? (
                    <a href={work.external_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                      {EXTERNAL_SOURCE_LABELS[work.external_source as ExternalSource] ?? work.external_source}
                      <ExternalLink className="size-3" />
                    </a>
                  ) : (
                    EXTERNAL_SOURCE_LABELS[work.external_source as ExternalSource]
                  )}
                  {work.imported_at && `（${formatDate(work.imported_at)} 取り込み）`}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
                <Button asChild variant="ghost" size="sm">
                  <Link href={`/works/${work.id}/history`}>
                    <History />
                    編集履歴
                  </Link>
                </Button>
                <Button asChild variant="ghost" size="sm">
                  <Link href={`/works/${work.id}/franchise`}>
                    <GitFork />
                    シリーズ・関連作品
                  </Link>
                </Button>
                {canEdit && (
                  <>
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/works/${work.id}/edit`}>
                        <Pencil />
                        編集
                      </Link>
                    </Button>
                    <DeleteWorkButton workId={work.id} />
                  </>
                )}
                {user && !canEdit && <ReportButton targetType="work" targetId={work.id} />}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>点数分布</CardTitle>
            </CardHeader>
            <CardContent>
              {work.stats.review_count === 0 ? (
                <p className="text-sm text-muted-foreground">まだレビューがありません</p>
              ) : (
                <ScoreDistributionChart data={distribution} />
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>項目別評価の平均</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 text-sm">
                {REVIEW_ASPECTS.map((a) => {
                  const row = aspects.find((x) => x.aspect === a.code);
                  return (
                    <li key={a.code} className="space-y-1">
                      <div className="flex justify-between">
                        <span>{a.name}</span>
                        <span className="text-muted-foreground tabular-nums">
                          {row ? `${row.avg.toFixed(1)}（${row.count}件）` : "未評価"}
                        </span>
                      </div>
                      <ScoreBar score={row ? row.avg : null} />
                    </li>
                  );
                })}
              </ul>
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
