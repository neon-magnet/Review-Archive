import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { WorkForm } from "@/components/works/work-form";
import { requireUser } from "@/lib/data/auth";
import { getWorkDetail } from "@/lib/data/works";
import { getMediaTypes } from "@/lib/data/media-types";
import { detailsToForm, formatExternalIds } from "@/lib/validations/work";

export const metadata: Metadata = { title: "作品を編集" };

export default async function EditWorkPage({ params }: PageProps<"/works/[id]/edit">) {
  const { id } = await params;
  const user = await requireUser(`/works/${id}/edit`);
  const [work, mediaTypes] = await Promise.all([getWorkDetail(id), getMediaTypes()]);
  if (!work) notFound();
  if (work.created_by !== user.id && user.profile.role !== "admin") notFound();

  return (
    <>
      <PageHeader title="作品を編集" description={work.title} />
      <WorkForm
        workId={work.id}
        mediaTypes={mediaTypes}
        userId={user.id}
        defaultValues={{
          media_type: work.media_type,
          title: work.title,
          aliases: work.aliases.join("\n"),
          synopsis: work.synopsis ?? "",
          cover_url: work.cover_url ?? "",
          release_date: work.release_date ?? "",
          status: work.status,
          tags: work.tags.map((t) => t.name).join(", "),
          creators: work.creators.map((c) => ({ name: c.name, role: c.role })),
          details: detailsToForm(work.media_type, work.details as Record<string, unknown>),
          external_ids: formatExternalIds(work.external_ids as Record<string, unknown>),
        }}
      />
    </>
  );
}
