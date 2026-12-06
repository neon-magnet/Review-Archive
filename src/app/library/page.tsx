import type { Metadata } from "next";
import Link from "next/link";
import { Heart, Library as LibraryIcon, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { TabLinks, buildHref } from "@/components/layout/tab-links";
import { WorkCard, WorkGrid } from "@/components/works/work-card";
import { LibraryEditDialog } from "@/components/library/library-edit-dialog";
import { LibrarySortSelect } from "@/components/library/library-sort-select";
import { RatingStars } from "@/components/reviews/rating-stars";
import { requireUser } from "@/lib/data/auth";
import { getLibraryCounts, getMyRatings, listLibrary, type LibrarySort } from "@/lib/data/library";
import { getMediaTypes } from "@/lib/data/media-types";
import { LIBRARY_STATUSES, LIBRARY_STATUS_SHORT, type LibraryStatus } from "@/lib/constants";
import { firstParam } from "@/lib/utils";

export const metadata: Metadata = { title: "マイライブラリ" };

const SORTS: LibrarySort[] = ["updated", "title", "release", "rating"];

export default async function LibraryPage({ searchParams }: PageProps<"/library">) {
  const user = await requireUser("/library");
  const sp = await searchParams;
  const statusParam = firstParam(sp.status);
  const status = LIBRARY_STATUSES.includes(statusParam as LibraryStatus) ? (statusParam as LibraryStatus) : undefined;
  const favorites = statusParam === "favorites";
  const type = firstParam(sp.type) || undefined;
  const sortParam = firstParam(sp.sort) as LibrarySort | undefined;
  const sort: LibrarySort = sortParam && SORTS.includes(sortParam) ? sortParam : "updated";

  const [counts, mediaTypes, library] = await Promise.all([
    getLibraryCounts(user.id),
    getMediaTypes(),
    listLibrary({ userId: user.id, status, favorites, mediaType: type, sort: sort === "rating" ? "updated" : sort, pageSize: 2000 }),
  ]);
  const myRatings = await getMyRatings(
    user.id,
    library.items.map((e) => e.work_id),
  );
  const items =
    sort === "rating"
      ? [...library.items].sort((a, b) => (myRatings.get(b.work_id) ?? 0) - (myRatings.get(a.work_id) ?? 0))
      : library.items;

  const tabParams = (s?: string) => buildHref("/library", { status: s, type, sort: sort === "updated" ? undefined : sort });

  return (
    <>
      <PageHeader
        title="マイライブラリ"
        description={`${counts.all} 作品を記録中`}
        actions={
          <Button asChild variant="outline">
            <Link href="/stats">統計を見る</Link>
          </Button>
        }
      />
      <TabLinks
        label="ステータス"
        className="mb-4"
        items={[
          { href: tabParams(), label: "すべて", active: !status && !favorites, count: counts.all },
          ...LIBRARY_STATUSES.map((s) => ({ href: tabParams(s), label: LIBRARY_STATUS_SHORT[s], active: status === s, count: counts[s] })),
          { href: tabParams("favorites"), label: "お気に入り", active: favorites, count: counts.favorites },
        ]}
      />
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[{ code: "", name: "すべて" }, ...mediaTypes].map((m) => (
            <Button key={m.code || "all"} asChild size="sm" variant={(type ?? "") === m.code ? "default" : "secondary"} className="rounded-full">
              <Link
                href={buildHref("/library", {
                  status: favorites ? "favorites" : status,
                  type: m.code || undefined,
                  sort: sort === "updated" ? undefined : sort,
                })}
              >
                {m.name}
              </Link>
            </Button>
          ))}
        </div>
        <LibrarySortSelect value={sort} />
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<LibraryIcon />}
          title="ライブラリに作品がありません"
          description="作品ページの「ライブラリに追加」から、気になる作品や視聴・読書中の作品を記録しましょう。"
          action={
            <Button asChild>
              <Link href="/works">作品を探す</Link>
            </Button>
          }
        />
      ) : (
        <WorkGrid>
          {items.map((entry) => {
            const mediaType = mediaTypes.find((m) => m.code === entry.work.media_type);
            const myRating = myRatings.get(entry.work_id);
            return (
              <WorkCard
                key={entry.work_id}
                work={entry.work}
                footer={
                  <div className="space-y-1.5 pt-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <Badge variant="secondary">{LIBRARY_STATUS_SHORT[entry.status]}</Badge>
                      {entry.is_favorite && <Heart className="size-3.5 fill-rose-400 text-rose-400" aria-label="お気に入り" />}
                      {entry.progress != null && (
                        <span className="text-xs text-muted-foreground">
                          {entry.progress}
                          {mediaType?.progress_unit ?? ""}
                        </span>
                      )}
                    </div>
                    {myRating && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        自分の評価 <RatingStars rating={myRating} size="xs" />
                      </div>
                    )}
                    <LibraryEditDialog
                      workId={entry.work_id}
                      workTitle={entry.work.title}
                      entry={entry}
                      progressUnit={mediaType?.progress_unit ?? null}
                      trigger={
                        <Button variant="outline" size="sm" className="h-7 w-full text-xs">
                          <SlidersHorizontal />
                          編集
                        </Button>
                      }
                    />
                  </div>
                }
              />
            );
          })}
        </WorkGrid>
      )}
    </>
  );
}
