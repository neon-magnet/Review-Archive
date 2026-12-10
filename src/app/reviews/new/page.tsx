import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ReviewForm } from "@/components/reviews/review-form";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/lib/data/auth";
import { getMyReviewId } from "@/lib/data/reviews";
import { getWork, listCategories } from "@/lib/data/works";
import { getLibraryItem } from "@/lib/data/library";
import { firstParam } from "@/lib/utils";

export const metadata: Metadata = { title: "レビューを書く" };

export default async function NewReviewPage({ searchParams }: PageProps<"/reviews/new">) {
  const workId = firstParam((await searchParams).work);
  const user = await requireUser(`/reviews/new${workId ? `?work=${workId}` : ""}`);
  if (!workId) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="レビューを書く" />
        <EmptyState
          title="レビューする作品を選んでください"
          description="作品ページの「レビューを書く」から投稿できます。"
          action={
            <Button asChild>
              <Link href="/explore">作品を探す</Link>
            </Button>
          }
        />
      </div>
    );
  }
  const work = await getWork(workId);
  if (!work) notFound();
  // 1 作品につき 1 レビュー。既にあれば編集画面へ
  const existing = await getMyReviewId(user.id, work.id);
  if (existing) redirect(`/reviews/${existing.id}/edit`);
  const [categories, library] = await Promise.all([listCategories(), getLibraryItem(user.id, work.id)]);
  const progressUnit = categories.find((c) => c.code === work.category)?.progress_unit ?? null;
  // 視聴・読書の途中なら、ライブラリの進捗を「何話時点の感想か」の初期値にする
  const item = library.item;
  const progressPoint = progressUnit && item && item.status !== "completed" && item.progress_current ? item.progress_current : null;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="レビューを書く" description={work.title} />
      {user.isSuspended ? (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          アカウントが利用停止中のため投稿できません。
        </p>
      ) : (
        <ReviewForm
          workId={work.id}
          workTitle={work.title}
          userId={user.id}
          progressUnit={progressUnit}
          defaultValues={progressPoint ? { progress_point: progressPoint } : undefined}
        />
      )}
    </div>
  );
}
