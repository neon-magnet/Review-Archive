import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { WorkForm } from "@/components/works/work-form";
import { ExternalSourceBadge } from "@/components/works/badges";
import { requireUser } from "@/lib/data/auth";
import { getWork, listCategories, listGenres } from "@/lib/data/works";
import { detailsToForm } from "@/lib/validations/work";

export const metadata: Metadata = { title: "作品を編集" };

export default async function EditWorkPage({ params }: PageProps<"/works/[id]/edit">) {
  const { id } = await params;
  const user = await requireUser(`/works/${id}/edit`);
  const [work, categories, genres] = await Promise.all([getWork(id), listCategories(), listGenres()]);
  if (!work) notFound();
  // 権限の最終判定は DB（can_edit_work）で行う
  if (work.created_by !== user.id && !user.isAdmin) notFound();

  return (
    <>
      <PageHeader
        title="作品を編集"
        description={
          <span className="flex flex-wrap items-center gap-2">
            {work.title}
            {work.external_source && <ExternalSourceBadge source={work.external_source} />}
          </span>
        }
      />
      {work.external_source && (
        <p className="mb-6 rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
          この作品は外部データベースから取り込まれました。ここで編集した内容は Review Archive 上の情報として保存され、
          取り込み時の外部データ（出典）は別に保持されます。
        </p>
      )}
      <WorkForm
        workId={work.id}
        categories={categories}
        genres={genres}
        userId={user.id}
        defaultValues={{
          category: work.category,
          title: work.title,
          original_title: work.original_title ?? "",
          aliases: work.aliases.join("\n"),
          description: work.description ?? "",
          cover_image_url: work.cover_image_url ?? "",
          release_date: work.release_date ?? "",
          status: work.status,
          tags: work.tags.map((t) => t.name).join(", "),
          genre_ids: work.genres.map((g) => g.id),
          creators: work.creators.map((c) => ({ name: c.name, role: c.role })),
          details: detailsToForm(work.category, work.metadata as Record<string, unknown>),
        }}
      />
    </>
  );
}
