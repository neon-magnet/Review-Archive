import Link from "next/link";
import { MessageSquareText, Users } from "lucide-react";
import type { WorkCardData } from "@/lib/data/types";
import { categoryLabel } from "@/lib/constants";
import { ScoreDisplay } from "@/components/reviews/score";
import { cn } from "@/lib/utils";
import { WorkCover } from "./work-cover";
import { SampleBadge } from "./badges";

export function WorkCard({
  work,
  rank,
  footer,
  className,
}: {
  work: WorkCardData;
  rank?: number;
  footer?: React.ReactNode;
  className?: string;
}) {
  const year = work.release_date?.slice(0, 4);
  return (
    <article className={cn("group relative flex flex-col gap-2", className)} data-testid="work-card">
      <Link href={`/works/${work.id}`} className="relative block rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <WorkCover
          title={work.title}
          category={work.category}
          coverUrl={work.cover_image_url}
          className="transition duration-200 group-hover:brightness-110 group-hover:ring-2 group-hover:ring-primary/50"
        />
        {rank != null && (
          <span
            className={cn(
              "absolute top-2 left-2 flex size-7 items-center justify-center rounded-md text-sm font-black shadow",
              rank <= 3 ? "bg-primary text-primary-foreground" : "bg-background/85 text-foreground",
            )}
          >
            {rank}
          </span>
        )}
        {work.is_sample && <SampleBadge compact className="absolute right-1.5 bottom-1.5 bg-background/80 text-[10px]" />}
      </Link>
      <div className="min-w-0 space-y-1">
        <Link href={`/works/${work.id}`} className="line-clamp-2 text-sm leading-snug font-medium hover:text-primary">
          {work.title}
        </Link>
        <p className="text-xs text-muted-foreground">
          {categoryLabel(work.category)}
          {year && ` ・ ${year}`}
        </p>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <ScoreDisplay score={work.score_avg} size="sm" label="平均評価" />
          <span className="inline-flex items-center gap-1" title="レビュー数">
            <MessageSquareText className="size-3" />
            <span className="sr-only">レビュー数</span>
            {work.review_count}
          </span>
          <span className="inline-flex items-center gap-1" title="ライブラリ登録数">
            <Users className="size-3" />
            <span className="sr-only">ライブラリ登録数</span>
            {work.library_count}
          </span>
        </div>
        {footer}
      </div>
    </article>
  );
}

export function WorkGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6", className)}>
      {children}
    </div>
  );
}

/** 横スクロールの作品列（トップページ用） */
export function WorkRow({ works, emptyText = "まだ作品がありません" }: { works: WorkCardData[]; emptyText?: string }) {
  if (works.length === 0) return <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">{emptyText}</p>;
  return (
    <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
      {works.map((w) => (
        <WorkCard key={w.id} work={w} className="w-32 shrink-0 snap-start sm:w-36" />
      ))}
    </div>
  );
}
