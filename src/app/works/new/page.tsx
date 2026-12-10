import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { NewWorkTabs } from "@/components/works/new-work-tabs";
import { requireUser } from "@/lib/data/auth";
import { listCategories, listGenres } from "@/lib/data/works";

export const metadata: Metadata = { title: "作品を登録" };

export default async function NewWorkPage() {
  const user = await requireUser("/works/new");
  const [categories, genres] = await Promise.all([listCategories(), listGenres()]);
  return (
    <>
      <PageHeader
        title="作品を登録"
        description="外部データベースから取り込むか、手動で登録できます。同じ作品が既にある場合は重複して登録されません。"
      />
      <NewWorkTabs categories={categories} genres={genres} userId={user.id} />
    </>
  );
}
