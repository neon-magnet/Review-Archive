import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ReviewForm } from "@/components/reviews/review-form";
import { requireUser } from "@/lib/data/auth";
import { getReview } from "@/lib/data/reviews";
import { listCategories } from "@/lib/data/works";
import { emptyAspectScores } from "@/lib/validations/review";

export const metadata: Metadata = { title: "レビューを編集" };

export default async function EditReviewPage({ params }: PageProps<"/reviews/[id]/edit">) {
  const { id } = await params;
  const user = await requireUser(`/reviews/${id}/edit`);
  const review = await getReview(id, user.id);
  // 自分のレビューのみ編集できる（他人のレビューは 404）
  if (!review || review.user_id !== user.id) notFound();
  const categories = await listCategories();
  const progressUnit = categories.find((c) => c.code === review.work.category)?.progress_unit ?? null;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={review.status === "draft" ? "下書きを編集" : "レビューを編集"} description={review.work.title} />
      <ReviewForm
        workId={review.work_id}
        workTitle={review.work.title}
        userId={user.id}
        reviewId={review.id}
        serverUpdatedAt={review.updated_at}
        existingImages={review.images}
        allowDraft={review.status === "draft"}
        progressUnit={progressUnit}
        defaultValues={{
          overall_score: review.overall_score,
          scores: { ...emptyAspectScores(), ...review.scores },
          title: review.title ?? "",
          body: review.body,
          is_spoiler: review.is_spoiler,
          progress_point: review.progress_point,
          tags: review.tags.map((t) => t.name).join(", "),
          status: review.status === "private" ? "private" : "published",
        }}
      />
    </div>
  );
}
