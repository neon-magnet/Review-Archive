import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Pagination } from "@/components/layout/pagination";
import { WorkCard, WorkGrid } from "@/components/works/work-card";
import { WorkFilters } from "@/components/works/work-filters";
import { searchWorks } from "@/lib/data/works";
import { getMediaTypes } from "@/lib/data/media-types";
import { getCurrentUser } from "@/lib/data/auth";
import { WORK_SORTS, WORK_STATUSES, type WorkSort, type WorkStatus } from "@/lib/constants";
import { clampPage, firstParam } from "@/lib/utils";

export const metadata: Metadata = { title: "作品を探す" };

export default async function WorksPage({ searchParams }: PageProps<"/works">) {
  const sp = await searchParams;
  const q = firstParam(sp.q)?.trim() || undefined;
  const type = firstParam(sp.type) || undefined;
  const statusParam = firstParam(sp.status);
  const status = WORK_STATUSES.includes(statusParam as WorkStatus) ? (statusParam as WorkStatus) : undefined;
  const sortParam = firstParam(sp.sort);
  const sort = sortParam && sortParam in WORK_SORTS ? (sortParam as WorkSort) : "newest";
  const tag = firstParam(sp.tag) || undefined;
  const page = clampPage(firstParam(sp.page));

  const [mediaTypes, user, result] = await Promise.all([
    getMediaTypes(),
    getCurrentUser(),
    searchWorks({ q, mediaType: type, status, tag, sort, page }),
  ]);

  return (
    <>
      <PageHeader
        title="作品を探す"
        description={q ? `「${q}」の検索結果 ${result.total} 件` : `${result.total} 件の作品`}
        actions={
          user && (
            <Button asChild>
              <Link href="/works/new">
                <Plus />
                作品を登録
              </Link>
            </Button>
          )
        }
      />
      <div className="mb-6">
        <Suspense>
          <WorkFilters mediaTypes={mediaTypes} />
        </Suspense>
      </div>
      {result.items.length === 0 ? (
        <EmptyState
          icon={<SearchX />}
          title="作品が見つかりませんでした"
          description="キーワードや絞り込み条件を変えてお試しください。見つからない作品は新しく登録できます。"
          action={
            user ? (
              <Button asChild>
                <Link href="/works/new">作品を登録する</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <WorkGrid>
          {result.items.map((w) => (
            <WorkCard key={w.id} work={w} />
          ))}
        </WorkGrid>
      )}
      <Pagination
        page={result.page}
        pageSize={result.pageSize}
        total={result.total}
        basePath="/works"
        params={{ q, type, status, sort: sort === "newest" ? undefined : sort, tag }}
      />
    </>
  );
}
