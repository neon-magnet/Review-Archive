import type { Metadata } from "next";
import Link from "next/link";
import { Plus, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Pagination } from "@/components/layout/pagination";
import { WorkCard, WorkGrid } from "@/components/works/work-card";
import { WorkFilters } from "@/components/works/work-filters";
import { TagList } from "@/components/works/tag-list";
import { getCurrentUser } from "@/lib/data/auth";
import { listCategories, listGenres, listPopularTags, searchWorks } from "@/lib/data/works";
import { WORK_SORTS, type WorkSort } from "@/lib/constants";
import { clampPage, firstParam } from "@/lib/utils";

export const metadata: Metadata = { title: "作品を探す" };

export default async function ExplorePage({ searchParams }: PageProps<"/explore">) {
  const sp = await searchParams;
  const q = firstParam(sp.q)?.trim() || undefined;
  const category = firstParam(sp.category) || undefined;
  const genre = firstParam(sp.genre) || undefined;
  const tag = firstParam(sp.tag) || undefined;
  const creator = firstParam(sp.creator)?.trim() || undefined;
  const yearRaw = Number(firstParam(sp.year));
  const year = Number.isInteger(yearRaw) && yearRaw >= 1800 && yearRaw <= 2200 ? yearRaw : undefined;
  const sortParam = firstParam(sp.sort);
  const sort: WorkSort = sortParam && sortParam in WORK_SORTS ? (sortParam as WorkSort) : "popular";
  const page = clampPage(firstParam(sp.page));

  const [user, categories, genres, tags, result] = await Promise.all([
    getCurrentUser(),
    listCategories(),
    listGenres(),
    listPopularTags(20),
    searchWorks({ q, category, genre, tag, creator, year, sort, page }),
  ]);
  const filtered = !!(q || category || genre || tag || creator || year);

  return (
    <div className="space-y-6">
      <PageHeader
        title="作品を探す"
        description="漫画・アニメ・映画・ゲーム・小説をタイトル、ジャンル、タグ、制作者、公開年で検索できます"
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
      <WorkFilters categories={categories} genres={genres} />
      {!filtered && tags.length > 0 && (
        <section aria-label="人気のタグ">
          <TagList tags={tags} basePath="/explore" />
        </section>
      )}
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {result.total.toLocaleString("ja-JP")} 件
        {q && `（「${q}」の検索結果）`}
      </p>
      {result.items.length === 0 ? (
        <EmptyState
          icon={<SearchX />}
          title="作品が見つかりませんでした"
          description="条件を変えるか、作品を新しく登録してください。外部データベースから取り込むこともできます。"
          action={
            user ? (
              <Button asChild>
                <Link href={`/works/new${q ? `?title=${encodeURIComponent(q)}` : ""}`}>作品を登録</Link>
              </Button>
            ) : (
              <Button asChild variant="secondary">
                <Link href="/login?next=/works/new">ログインして作品を登録</Link>
              </Button>
            )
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
        basePath="/explore"
        params={{ q, category, genre, tag, creator, year: year ? String(year) : undefined, sort: sort === "popular" ? undefined : sort }}
      />
    </div>
  );
}
