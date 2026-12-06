import type { Metadata } from "next";
import Link from "next/link";
import { Heart, LayoutGrid, Library as LibraryIcon, List, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Pagination } from "@/components/layout/pagination";
import { ParamSelect } from "@/components/layout/param-select";
import { TabLinks, buildHref } from "@/components/layout/tab-links";
import { WorkCard, WorkGrid } from "@/components/works/work-card";
import { WorkCover } from "@/components/works/work-cover";
import { LibraryEditDialog } from "@/components/library/library-edit-dialog";
import { LibraryStatusMenu } from "@/components/library/library-control";
import { ScoreDisplay } from "@/components/reviews/score";
import { requireUser } from "@/lib/data/auth";
import { LIBRARY_SORTS, listLibrary, type LibrarySort } from "@/lib/data/library";
import { listFavorites } from "@/lib/data/library";
import { listCategories } from "@/lib/data/works";
import { LIBRARY_STATUSES, categoryLabel, libraryStatusLabel, type LibraryStatus } from "@/lib/constants";
import type { LibraryItemWithWork } from "@/lib/data/types";
import type { CategoryInfo } from "@/lib/constants";
import { clampPage, firstParam, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "マイライブラリ" };

function Progress({ item }: { item: LibraryItemWithWork }) {
  if (item.progress_percent == null && item.progress_current == null) return null;
  const pct = item.progress_percent ?? (item.progress_total ? Math.round(((item.progress_current ?? 0) / item.progress_total) * 100) : null);
  return (
    <div className="space-y-1">
      {pct != null && (
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="進捗">
          <div className="h-full bg-primary" style={{ width: `${Math.min(100, pct)}%` }} />
        </div>
      )}
      <p className="text-[11px] text-muted-foreground tabular-nums">
        {item.progress_current != null && `${item.progress_current}${item.progress_total ? ` / ${item.progress_total}` : ""}`}
        {pct != null && ` (${pct}%)`}
      </p>
    </div>
  );
}

function EditButton({ item, categories }: { item: LibraryItemWithWork; categories: CategoryInfo[] }) {
  return (
    <LibraryEditDialog
      workId={item.work_id}
      workTitle={item.work.title}
      category={item.work.category}
      categories={categories}
      item={item}
      isFavorite={item.is_favorite}
      note={item.personal_note}
      trigger={
        <Button variant="ghost" size="icon" className="size-8" aria-label={`${item.work.title} の記録を編集`}>
          <SlidersHorizontal />
        </Button>
      }
    />
  );
}

export default async function LibraryPage({ searchParams }: PageProps<"/library">) {
  const user = await requireUser("/library");
  const sp = await searchParams;
  const statusParam = firstParam(sp.status);
  const favorites = statusParam === "favorites";
  const status = LIBRARY_STATUSES.includes(statusParam as LibraryStatus) ? (statusParam as LibraryStatus) : undefined;
  const category = firstParam(sp.category) || undefined;
  const sortParam = firstParam(sp.sort);
  const sort: LibrarySort = sortParam && sortParam in LIBRARY_SORTS ? (sortParam as LibrarySort) : "updated";
  const view = firstParam(sp.view) === "list" ? "list" : "grid";
  const page = clampPage(firstParam(sp.page));

  const [categories, library, favoriteWorks] = await Promise.all([
    listCategories(),
    listLibrary(user.id, { status, category, sort, page, isSelf: true }),
    favorites ? listFavorites(user.id, 200) : Promise.resolve(null),
  ]);
  const base = {
    status: statusParam && (status || favorites) ? statusParam : undefined,
    category,
    sort: sort === "updated" ? undefined : sort,
    view: view === "list" ? "list" : undefined,
  };
  const statusName = (s: LibraryStatus) => (category ? libraryStatusLabel(s, category, categories) : libraryStatusLabel(s, "", categories));

  return (
    <div className="space-y-4">
      <PageHeader title="マイライブラリ" description="ステータスや進捗、評価をまとめて管理できます" />
      <TabLinks
        label="ステータス"
        items={[
          { href: buildHref("/library", { ...base, status: undefined, page: undefined }), label: "すべて", active: !status && !favorites, count: library.counts.all },
          ...LIBRARY_STATUSES.map((s) => ({
            href: buildHref("/library", { ...base, status: s }),
            label: statusName(s),
            active: status === s,
            count: library.counts[s],
          })),
          { href: buildHref("/library", { ...base, status: "favorites" }), label: "お気に入り", active: favorites },
        ]}
      />
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-1 gap-2 overflow-x-auto pb-1" role="group" aria-label="カテゴリ">
          {[{ code: "", name: "すべて" }, ...categories].map((m) => (
            <Button key={m.code || "all"} asChild size="sm" variant={(category ?? "") === m.code ? "default" : "secondary"} className="shrink-0 rounded-full">
              <Link href={buildHref("/library", { ...base, category: m.code || undefined })}>{m.name}</Link>
            </Button>
          ))}
        </div>
        {!favorites && <ParamSelect param="sort" value={sort} defaultValue="updated" options={LIBRARY_SORTS} label="ライブラリの並び替え" />}
        <div className="flex rounded-md border" role="group" aria-label="表示形式">
          <Button asChild variant={view === "grid" ? "secondary" : "ghost"} size="icon" className="size-9 rounded-r-none">
            <Link href={buildHref("/library", { ...base, view: undefined })} aria-label="カード表示" aria-current={view === "grid" ? "true" : undefined}>
              <LayoutGrid />
            </Link>
          </Button>
          <Button asChild variant={view === "list" ? "secondary" : "ghost"} size="icon" className="size-9 rounded-l-none">
            <Link href={buildHref("/library", { ...base, view: "list" })} aria-label="リスト表示" aria-current={view === "list" ? "true" : undefined}>
              <List />
            </Link>
          </Button>
        </div>
      </div>

      {favorites ? (
        favoriteWorks!.length === 0 ? (
          <EmptyState icon={<Heart />} title="お気に入りの作品はまだありません" description="作品ページのハートボタンでお気に入りに追加できます。" />
        ) : (
          <WorkGrid>
            {favoriteWorks!
              .filter((w) => !category || w.category === category)
              .map((w) => (
                <WorkCard key={w.id} work={w} />
              ))}
          </WorkGrid>
        )
      ) : library.items.length === 0 ? (
        <EmptyState
          icon={<LibraryIcon />}
          title={library.counts.all === 0 && !category ? "ライブラリは空です" : "該当する作品がありません"}
          description="作品ページからステータスを設定すると、ここに追加されます。"
          action={
            <Button asChild>
              <Link href="/explore">作品を探す</Link>
            </Button>
          }
        />
      ) : view === "grid" ? (
        <WorkGrid>
          {library.items.map((item) => (
            <WorkCard
              key={item.id}
              work={item.work}
              footer={
                <div className="space-y-2">
                  <div className="flex items-center gap-1">
                    <div className="min-w-0 flex-1">
                      <LibraryStatusMenu workId={item.work_id} category={item.work.category} categories={categories} status={item.status} compact />
                    </div>
                    <EditButton item={item} categories={categories} />
                  </div>
                  <Progress item={item} />
                  {item.my_score != null && (
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      自分の評価 <ScoreDisplay score={item.my_score} digits={0} size="xs" />
                    </p>
                  )}
                </div>
              }
            />
          ))}
        </WorkGrid>
      ) : (
        <ul className="divide-y rounded-xl border bg-card" data-testid="library-list">
          {library.items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 p-3">
              <Link href={`/works/${item.work_id}`} className="w-12 shrink-0">
                <WorkCover title={item.work.title} category={item.work.category} coverUrl={item.work.cover_image_url} size="xs" />
              </Link>
              <div className="min-w-0 flex-1 space-y-1">
                <Link href={`/works/${item.work_id}`} className="line-clamp-1 font-medium hover:text-primary">
                  {item.is_favorite && <Heart className="mr-1 inline size-3.5 fill-rose-400 text-rose-400" aria-label="お気に入り" />}
                  {item.work.title}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {categoryLabel(item.work.category, categories)}
                  {item.completed_at && ` ・ 完了 ${formatDate(item.completed_at)}`}
                  {item.consumption_count > 1 && ` ・ ${item.consumption_count}回目`}
                </p>
                <div className="max-w-xs">
                  <Progress item={item} />
                </div>
              </div>
              <ScoreDisplay score={item.my_score} digits={0} size="sm" label="自分の評価" />
              <div className="hidden w-40 sm:block">
                <LibraryStatusMenu workId={item.work_id} category={item.work.category} categories={categories} status={item.status} compact />
              </div>
              <EditButton item={item} categories={categories} />
            </li>
          ))}
        </ul>
      )}
      {!favorites && <Pagination page={library.page} pageSize={library.pageSize} total={library.total} basePath="/library" params={base} />}
    </div>
  );
}
