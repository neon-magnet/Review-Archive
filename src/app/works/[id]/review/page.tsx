import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ReviewForm } from "@/components/reviews/review-form";
import { WorkCover } from "@/components/works/work-cover";
import { MediaBadge } from "@/components/works/media-badge";
import { requireUser } from "@/lib/data/auth";
import { getWorkDetail } from "@/lib/data/works";
import { getMyReviewForWork } from "@/lib/data/reviews";

export const metadata: Metadata = { title: "レビューを書く" };

export default async function WriteReviewPage({ params }: PageProps<"/works/[id]/review">) {
  const { id } = await params;
  const user = await requireUser(`/works/${id}/review`);
  const work = await getWorkDetail(id);
  if (!work) notFound();
  const existing = await getMyReviewForWork(work.id, user.id);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={existing ? "レビューを編集" : "レビューを書く"} />
      <Link href={`/works/${work.id}`} className="mb-8 flex items-center gap-4 rounded-xl border bg-card p-3 hover:bg-accent/40">
        <WorkCover title={work.title} mediaType={work.media_type} coverUrl={work.cover_url} size="sm" className="w-14" />
        <div className="min-w-0">
          <MediaBadge mediaType={work.media_type} />
          <p className="mt-1 truncate font-semibold">{work.title}</p>
        </div>
      </Link>
      <ReviewForm
        workId={work.id}
        defaultValues={
          existing
            ? { rating: existing.rating, title: existing.title ?? "", body: existing.body, has_spoilers: existing.has_spoilers }
            : undefined
        }
      />
    </div>
  );
}
