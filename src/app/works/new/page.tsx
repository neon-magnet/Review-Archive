import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { WorkForm } from "@/components/works/work-form";
import { requireUser } from "@/lib/data/auth";
import { getMediaTypes } from "@/lib/data/media-types";

export const metadata: Metadata = { title: "作品を登録" };

export default async function NewWorkPage() {
  const user = await requireUser("/works/new");
  const mediaTypes = await getMediaTypes();
  return (
    <>
      <PageHeader title="作品を登録" description="データベースにまだない作品を登録できます。登録した作品は誰でも閲覧・レビューできます。" />
      <WorkForm workId={null} mediaTypes={mediaTypes} userId={user.id} />
    </>
  );
}
