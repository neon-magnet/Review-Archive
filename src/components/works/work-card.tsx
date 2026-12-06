import Link from "next/link";
import { MessageSquareText, Users } from "lucide-react";
import type { WorkCardData } from "@/lib/data/types";
import { mediaTypeLabel } from "@/lib/constants";
import { RatingStars } from "@/components/reviews/rating-stars";
import { cn } from "@/lib/utils";
import { WorkCover } from "./work-cover";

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
    <article className={cn("group relative flex flex-col gap-2", className)}>
      <Link href={`/works/${work.id}`} className="relative block rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <WorkCover
          title={work.title}
          mediaType={work.media_type}
          coverUrl={work.cover_url}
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
      </Link>
      <div className="min-w-0 space-y-1">
        <Link href={`/works/${work.id}`} className="line-clamp-2 text-sm leading-snug font-medium hover:text-primary">
          {work.title}
        </Link>
        <p className="text-xs text-muted-foreground">
          {mediaTypeLabel(work.media_type)}
          {year && ` ・ ${year}`}
        </p>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <RatingStars rating={work.rating_avg} size="xs" showValue className="[&>span:last-child]:text-xs" />
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1" title="レビュー数">
            <MessageSquareText className="size-3" />
            {work.review_count}
          </span>
          <span className="inline-flex items-center gap-1" title="ライブラリ登録数">
            <Users className="size-3" />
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
