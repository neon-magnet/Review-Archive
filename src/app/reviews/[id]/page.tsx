import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ReviewCard } from "@/components/reviews/review-card";
import { CommentSection } from "@/components/reviews/comment-section";
import { getCurrentUser } from "@/lib/data/auth";
import { getReview, listComments } from "@/lib/data/reviews";

export async function generateMetadata({ params }: PageProps<"/reviews/[id]">): Promise<Metadata> {
  const { id } = await params;
  const review = await getReview(id, null);
  if (!review) return { title: "レビューが見つかりません" };
  return { title: `${review.work.title} のレビュー（${review.author.display_name}）` };
}

export default async function ReviewDetailPage({ params }: PageProps<"/reviews/[id]">) {
  const { id } = await params;
  const user = await getCurrentUser();
  const review = await getReview(id, user?.id ?? null);
  if (!review) notFound();
  const comments = await listComments(review.id);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <Link href={`/works/${review.work.id}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {review.work.title}
      </Link>
      <ReviewCard review={review} viewerId={user?.id ?? null} clamp={false} />
      <CommentSection reviewId={review.id} reviewAuthorId={review.user_id} comments={comments} viewerId={user?.id ?? null} />
    </div>
  );
}
