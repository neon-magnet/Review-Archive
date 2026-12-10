import Link from "next/link";
import { EyeOff, Heart, Lock, MessageCircle, Pencil, FileText } from "lucide-react";
import type { ReviewListItem } from "@/lib/data/types";
import { categoryLabel } from "@/lib/constants";
import { formatDate, formatRelativeTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/users/user-avatar";
import { WorkCover } from "@/components/works/work-cover";
import { SampleBadge } from "@/components/works/badges";
import { ScoreDisplay } from "./score";

export function SpoilerBadge({ className }: { className?: string }) {
  return (
    <Badge variant="outline" className={`border-amber-500/40 text-amber-300 ${className ?? ""}`}>
      <EyeOff />
      ネタバレあり
    </Badge>
  );
}

export function ReviewStatusBadge({ status }: { status: ReviewListItem["status"] }) {
  if (status === "published") return null;
  return (
    <Badge variant="muted">
      {status === "draft" ? <FileText /> : <Lock />}
      {status === "draft" ? "下書き" : "非公開"}
    </Badge>
  );
}

/**
 * レビュー一覧の 1 件。作品画像・作品名・レビュータイトル・投稿者・総合評価・投稿日・
 * いいね数・コメント数・ネタバレ表示を含む。ネタバレレビューは本文の抜粋を表示しない。
 */
export function ReviewCard({
  review,
  viewerId,
  showWork = true,
}: {
  review: ReviewListItem;
  viewerId: string | null;
  showWork?: boolean;
}) {
  const isOwner = viewerId === review.author.id;
  const date = review.published_at ?? review.updated_at;

  return (
    <article className="flex gap-4 rounded-xl border bg-card p-4" data-testid="review-card">
      {showWork && (
        <Link href={`/works/${review.work.id}`} className="w-14 shrink-0 sm:w-16">
          <WorkCover title={review.work.title} category={review.work.category} coverUrl={review.work.cover_image_url} size="sm" />
        </Link>
      )}
      <div className="min-w-0 flex-1 space-y-2">
        {showWork && (
          <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Link href={`/works/${review.work.id}`} className="text-sm font-semibold text-primary hover:underline">
              {review.work.title}
            </Link>
            <span>{categoryLabel(review.work.category)}</span>
            {review.work.is_sample && <SampleBadge compact className="text-[10px]" />}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <ScoreDisplay score={review.overall_score} digits={0} size="lg" label="総合評価" />
          {review.is_spoiler && <SpoilerBadge />}
          {review.progress_label && (
            <Badge variant="outline" className="text-sky-300/90" data-testid="progress-badge">
              {review.progress_label}時点の感想
            </Badge>
          )}
          {!review.is_spoiler && review.has_inline_spoiler && (
            <Badge variant="outline" className="text-amber-300/80">
              一部ネタバレ（伏せ字）
            </Badge>
          )}
          <ReviewStatusBadge status={review.status} />
        </div>
        <h3 className="font-semibold">
          <Link href={`/reviews/${review.id}`} className="hover:underline">
            {review.title || "（タイトルなし）"}
          </Link>
        </h3>
        {review.gate.hidden && review.gate.reason === "progress" ? (
          <p className="text-sm text-muted-foreground" data-testid="progress-hidden">
            {review.gate.label}。
            <Link href={`/reviews/${review.id}`} className="ml-1 text-primary hover:underline">
              レビューを開く
            </Link>
          </p>
        ) : review.is_spoiler ? (
          <p className="text-sm text-muted-foreground">
            ネタバレを含むため本文は省略しています。
            <Link href={`/reviews/${review.id}`} className="ml-1 text-primary hover:underline">
              レビューを開く
            </Link>
          </p>
        ) : (
          review.excerpt && <p className="line-clamp-3 text-sm text-muted-foreground">{review.excerpt}</p>
        )}
        <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs text-muted-foreground">
          <Link href={`/users/${review.author.username}`} className="flex items-center gap-2 hover:text-foreground">
            <UserAvatar user={review.author} className="size-6" />
            <span className="font-medium">{review.author.display_name}</span>
          </Link>
          <time dateTime={date} title={formatDate(date)}>
            {formatRelativeTime(date)}
          </time>
          <span className="inline-flex items-center gap-1" aria-label={`いいね ${review.like_count} 件`}>
            <Heart className={review.liked_by_me ? "size-3.5 fill-rose-400 text-rose-400" : "size-3.5"} />
            {review.like_count}
          </span>
          <span className="inline-flex items-center gap-1" aria-label={`コメント ${review.comment_count} 件`}>
            <MessageCircle className="size-3.5" />
            {review.comment_count}
          </span>
          {isOwner && (
            <Button asChild variant="ghost" size="sm" className="ml-auto h-7 px-2">
              <Link href={`/reviews/${review.id}/edit`}>
                <Pencil />
                編集
              </Link>
            </Button>
          )}
        </footer>
      </div>
    </article>
  );
}
