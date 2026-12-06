import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/layout/page-header";
import { DeleteTagButton } from "@/components/admin/admin-forms";
import { adminListTags } from "@/lib/data/admin";
import { firstParam, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "タグ管理" };

export default async function AdminTagsPage({ searchParams }: PageProps<"/admin/tags">) {
  const q = firstParam((await searchParams).q)?.trim().slice(0, 50) || undefined;
  const tags = await adminListTags(q);
  return (
    <div className="space-y-4">
      <PageHeader title="タグ管理" description="不適切なタグや重複したタグを削除できます（最新 200 件まで表示）" />
      <form className="flex max-w-md gap-2" role="search">
        <Input name="q" defaultValue={q} placeholder="タグ名で検索" aria-label="タグ検索" />
        <Button type="submit" variant="secondary">
          検索
        </Button>
      </form>
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2 text-left">タグ</th>
              <th scope="col" className="px-3 py-2 text-right">作品</th>
              <th scope="col" className="px-3 py-2 text-right">レビュー</th>
              <th scope="col" className="px-3 py-2 text-left">作成日</th>
              <th scope="col" className="px-3 py-2 text-right">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {tags.map((t) => (
              <tr key={t.id}>
                <td className="px-3 py-2">
                  <Link href={`/explore?tag=${encodeURIComponent(t.slug)}`} className="hover:text-primary">
                    #{t.name}
                  </Link>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{t.works}</td>
                <td className="px-3 py-2 text-right tabular-nums">{t.reviews}</td>
                <td className="px-3 py-2 text-xs text-muted-foreground">{formatDate(t.created_at)}</td>
                <td className="px-3 py-2 text-right">
                  <DeleteTagButton tagId={t.id} name={t.name} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
