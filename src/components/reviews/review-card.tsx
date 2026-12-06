import Link from "next/link";
import { MessageCircle, Pencil } from "lucide-react";
import type { ReviewWithMeta } from "@/lib/data/types";
import { formatRelativeTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/users/user-avatar";
import { WorkCover } from "@/components/works/work-cover";
import { RatingStars } from "./rating-stars";
import { ReviewBody } from "./review-body";
import { LikeButton } from "./like-button";
import { DeleteReviewButton } from "./delete-review-button";

export function ReviewCard({
  review,
  viewerId,
  showWork = true,
  clamp = true,
}: {
  review: ReviewWithMeta;
  viewerId: string | null;
  showWork?: boolean;
  clamp?: boolean;
}) {
  const isOwner = viewerId === review.user_id;
  const edited = review.updated_at && new Date(review.updated_at).getTime() - new Date(review.created_at).getTime() > 60_000;

  return (
    <article className="flex gap-4 rounded-xl border bg-card p-4" data-testid="review-card">
      {showWork && (
        <Link href={`/works/${review.work.id}`} className="hidden w-16 shrink-0 sm:block">
          <WorkCover title={review.work.title} mediaType={review.work.media_type} coverUrl={review.work.cover_url} size="sm" />
        </Link>
      )}
      <div className="min-w-0 flex-1 space-y-3">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link href={`/users/${review.author.username}`} className="flex items-center gap-2 hover:text-primary">
            <UserAvatar user={review.author} className="size-7" />
            <span className="text-sm font-medium">{review.author.display_name}</span>
          </Link>
          <span className="text-xs text-muted-foreground">
            <Link href={`/reviews/${review.id}`} className="hover:underline">
              <time dateTime={review.created_at}>{formatRelativeTime(review.created_at)}</time>
            </Link>
            {edited && "（編集済み）"}
          </span>
        </header>

        {showWork && (
          <Link href={`/works/${review.work.id}`} className="block text-sm font-semibold text-primary hover:underline">
            {review.work.title}
          </Link>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <RatingStars rating={review.rating} size="md" showValue />
          {review.has_spoilers && (
            <Badge variant="outline" className="border-amber-500/40 text-amber-300">
              ネタバレあり
            </Badge>
          )}
        </div>

        {review.title && (
          <h3 className="font-semibold">
            <Link href={`/reviews/${review.id}`} className="hover:underline">
              {review.title}
            </Link>
          </h3>
        )}
        <ReviewBody body={review.body} hasSpoilers={review.has_spoilers} clamp={clamp} />

        <footer className="-ml-2 flex flex-wrap items-center gap-1">
          <LikeButton
            reviewId={review.id}
            liked={review.liked_by_me}
            count={review.like_count}
            disabled={isOwner}
            isLoggedIn={viewerId !== null}
          />
          <Button asChild variant="ghost" size="sm" className="gap-1.5 px-2">
            <Link href={`/reviews/${review.id}#comments`} aria-label={`コメント ${review.comment_count} 件`}>
              <MessageCircle className="size-4" />
              <span className="tabular-nums">{review.comment_count}</span>
            </Link>
          </Button>
          {isOwner && (
            <>
              <Button asChild variant="ghost" size="sm" className="ml-auto px-2 text-muted-foreground">
                <Link href={`/works/${review.work_id}/review`}>
                  <Pencil />
                  編集
                </Link>
              </Button>
              <DeleteReviewButton reviewId={review.id} />
            </>
          )}
        </footer>
      </div>
    </article>
  );
}
