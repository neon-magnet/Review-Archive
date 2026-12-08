import type { Metadata } from "next";
import { toPlainText } from "@/lib/markdown";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, History, MessageCircle, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CommentSection } from "@/components/reviews/comment-section";
import { DeleteReviewButton } from "@/components/reviews/delete-review-button";
import { LikeButton } from "@/components/reviews/like-button";
import { MarkdownBody } from "@/components/reviews/markdown-body";
import { ReportButton } from "@/components/reviews/report-button";
import { ReviewStatusBadge, SpoilerBadge } from "@/components/reviews/review-card";
import { ScoreBar, ScoreDisplay } from "@/components/reviews/score";
import { SpoilerGate } from "@/components/reviews/spoiler-gate";
import { ReviewImages } from "@/components/reviews/review-images";
import { UserAvatar } from "@/components/users/user-avatar";
import { WorkCover } from "@/components/works/work-cover";
import { SampleBadge } from "@/components/works/badges";
import { TagList } from "@/components/works/tag-list";
import { getCurrentUser } from "@/lib/data/auth";
import { getReview, listComments, listReviewRevisions } from "@/lib/data/reviews";
import { categoryLabel } from "@/lib/constants";
import { REVIEW_ASPECTS } from "@/lib/rating";
import { formatDate } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/reviews/[id]">): Promise<Metadata> {
  const { id } = await params;
  const review = await getReview(id, null);
  if (!review) return { title: "レビューが見つかりません" };
  const title = `${review.work.title} のレビュー（${review.author.display_name}）`;
  // ネタバレ指定のレビューは本文を共有カードに出さない（部分ネタバレは toPlainText で伏せる）
  const score = review.overall_score == null ? "" : `評価 ${review.overall_score}/10。`;
  const description = review.is_spoiler ? `${score}ネタバレを含むレビューです。` : `${score}${toPlainText(review.body, 120)}`;
  return {
    title,
    description,
    alternates: { canonical: `/reviews/${review.id}` },
    openGraph: { type: "article", title, description },
    robots: review.status === "published" ? undefined : { index: false },
  };
}

export default async function ReviewDetailPage({ params }: PageProps<"/reviews/[id]">) {
  const { id } = await params;
  const user = await getCurrentUser();
  const review = await getReview(id, user?.id ?? null);
  // 非公開・下書き・非公開ユーザーのレビューは RLS により取得できず 404 になる
  if (!review) notFound();
  const isOwner = user?.id === review.user_id;
  const [comments, revisions] = await Promise.all([
    listComments(review.id, user?.id),
    isOwner ? listReviewRevisions(review.id) : Promise.resolve([]),
  ]);
  const edited = new Date(review.updated_at).getTime() - new Date(review.published_at ?? review.created_at).getTime() > 60_000;
  const ratedAspects = REVIEW_ASPECTS.filter((a) => review.scores[a.code] != null);

  const body = (
    <div className="space-y-4">
      <MarkdownBody source={review.body} />
      <ReviewImages images={review.images} />
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <Link href={`/works/${review.work.id}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {review.work.title}
      </Link>

      <article className="space-y-6 rounded-xl border bg-card p-5 sm:p-6" data-testid="review-detail">
        <header className="flex gap-4">
          <Link href={`/works/${review.work.id}`} className="w-16 shrink-0 sm:w-20">
            <WorkCover title={review.work.title} category={review.work.category} coverUrl={review.work.cover_image_url} size="sm" />
          </Link>
          <div className="min-w-0 flex-1 space-y-2">
            <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Link href={`/works/${review.work.id}`} className="text-sm font-semibold text-primary hover:underline">
                {review.work.title}
              </Link>
              {categoryLabel(review.work.category)}
              {review.work.is_sample && <SampleBadge compact className="text-[10px]" />}
            </p>
            <h1 className="text-xl font-bold">{review.title || "（タイトルなし）"}</h1>
            <div className="flex flex-wrap items-center gap-2">
              <ScoreDisplay score={review.overall_score} digits={0} size="xl" label="総合評価" />
              {review.is_spoiler && <SpoilerBadge />}
              {review.progress_label && (
                <Badge variant="outline" className="text-sky-300/90" data-testid="progress-badge">
                  {review.progress_label}時点の感想
                </Badge>
              )}
              <ReviewStatusBadge status={review.status} />
            </div>
          </div>
        </header>

        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Link href={`/users/${review.author.username}`} className="flex items-center gap-2 hover:text-primary">
            <UserAvatar user={review.author} className="size-8" />
            <span className="font-medium">{review.author.display_name}</span>
          </Link>
          <span className="text-xs text-muted-foreground">
            投稿 {formatDate(review.published_at ?? review.created_at)}
            {edited && ` ・ 更新 ${formatDate(review.updated_at)}`}
          </span>
        </div>

        {ratedAspects.length > 0 && (
          <dl className="grid gap-2 rounded-lg bg-muted/30 p-4 sm:grid-cols-2">
            {ratedAspects.map((a) => (
              <div key={a.code} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <dt>{a.name}</dt>
                  <dd className="font-semibold tabular-nums">{review.scores[a.code]}</dd>
                </div>
                <ScoreBar score={review.scores[a.code] ?? null} />
              </div>
            ))}
          </dl>
        )}

        {/* 閲覧者の進捗より先の時点・ネタバレ指定のレビューは伏せる（判定は getReview 内の progressGate） */}
        {review.gate.hidden ? <SpoilerGate label={review.gate.label}>{body}</SpoilerGate> : body}

        {review.tags.length > 0 && <TagList tags={review.tags} basePath="/explore" />}

        <footer className="-ml-2 flex flex-wrap items-center gap-1 border-t pt-3">
          <LikeButton
            reviewId={review.id}
            liked={review.liked_by_me}
            count={review.like_count}
            disabled={isOwner || review.status !== "published"}
            isLoggedIn={!!user}
          />
          <Button asChild variant="ghost" size="sm" className="gap-1.5 px-2">
            <a href="#comments" aria-label={`コメント ${review.comment_count} 件`}>
              <MessageCircle className="size-4" />
              <span className="tabular-nums">{review.comment_count}</span>
            </a>
          </Button>
          <div className="ml-auto flex items-center gap-1">
            {isOwner ? (
              <>
                <Button asChild variant="ghost" size="sm" className="px-2">
                  <Link href={`/reviews/${review.id}/edit`}>
                    <Pencil />
                    編集
                  </Link>
                </Button>
                <DeleteReviewButton reviewId={review.id} redirectTo={`/works/${review.work.id}`} />
              </>
            ) : (
              user && <ReportButton targetType="review" targetId={review.id} />
            )}
          </div>
        </footer>
      </article>

      {isOwner && revisions.length > 0 && (
        <details className="rounded-xl border bg-card p-4 text-sm">
          <summary className="flex cursor-pointer items-center gap-2 font-medium">
            <History className="size-4" />
            編集履歴（{revisions.length}件・自分だけに表示）
          </summary>
          <ol className="mt-3 space-y-3">
            {revisions.map((r) => (
              <li key={r.id} className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">
                  {formatDate(r.created_at)} 時点 ・ 総合 {r.overall_score ?? "—"} 点
                </p>
                <p className="font-medium">{r.title || "（タイトルなし）"}</p>
                <p className="line-clamp-3 text-muted-foreground whitespace-pre-wrap">{r.body}</p>
              </li>
            ))}
          </ol>
        </details>
      )}

      {review.status === "published" ? (
        <CommentSection
          reviewId={review.id}
          reviewAuthorId={review.user_id}
          comments={comments}
          viewerId={user?.id ?? null}
          commentCount={review.comment_count}
        />
      ) : (
        <p className="text-sm text-muted-foreground">公開されていないレビューにはコメントできません。</p>
      )}
    </div>
  );
}
