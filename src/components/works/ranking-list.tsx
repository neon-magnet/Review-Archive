import Link from "next/link";
import type { RankingItem } from "@/lib/data/stats";
import { mediaTypeLabel } from "@/lib/constants";
import { formatRating } from "@/lib/rating";
import { cn } from "@/lib/utils";
import { WorkCover } from "./work-cover";
import { RatingStars } from "@/components/reviews/rating-stars";

/** コンパクトなランキング（サイドバー・ホーム用） */
export function CompactRankingList({ items }: { items: RankingItem[] }) {
  return (
    <ol className="space-y-3">
      {items.map((item) => (
        <li key={item.work.id}>
          <Link href={`/works/${item.work.id}`} className="group flex items-center gap-3">
            <span
              className={cn(
                "w-5 shrink-0 text-center text-sm font-black tabular-nums",
                item.rank <= 3 ? "text-primary" : "text-muted-foreground",
              )}
            >
              {item.rank}
            </span>
            <WorkCover title={item.work.title} mediaType={item.work.media_type} coverUrl={item.work.cover_url} size="xs" className="w-10 shrink-0 rounded-md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium group-hover:text-primary">{item.work.title}</p>
              <p className="text-xs text-muted-foreground">
                {mediaTypeLabel(item.work.media_type)} ・ ★{formatRating(item.avg_rating)} ({item.review_count})
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** ランキングページ用の詳細リスト */
export function RankingTable({ items, sortLabel }: { items: RankingItem[]; sortLabel: string }) {
  return (
    <ol className="divide-y rounded-xl border bg-card">
      {items.map((item) => (
        <li key={item.work.id} className="flex items-center gap-4 p-3 sm:p-4" data-testid="ranking-item">
          <span
            className={cn(
              "w-8 shrink-0 text-center text-xl font-black tabular-nums",
              item.rank === 1 && "text-amber-300",
              item.rank === 2 && "text-zinc-300",
              item.rank === 3 && "text-orange-400",
              item.rank > 3 && "text-muted-foreground",
            )}
          >
            {item.rank}
          </span>
          <Link href={`/works/${item.work.id}`} className="w-14 shrink-0 sm:w-16">
            <WorkCover title={item.work.title} mediaType={item.work.media_type} coverUrl={item.work.cover_url} size="sm" />
          </Link>
          <div className="min-w-0 flex-1 space-y-1">
            <Link href={`/works/${item.work.id}`} className="line-clamp-2 font-medium hover:text-primary">
              {item.work.title}
            </Link>
            <p className="text-xs text-muted-foreground">
              {mediaTypeLabel(item.work.media_type)}
              {item.work.release_date && ` ・ ${item.work.release_date.slice(0, 4)}`}
            </p>
            <RatingStars rating={item.avg_rating} size="sm" showValue />
          </div>
          <dl className="hidden shrink-0 grid-cols-2 gap-x-6 gap-y-1 text-right text-xs sm:grid">
            <dt className="text-muted-foreground">レビュー</dt>
            <dd className="font-semibold tabular-nums">{item.review_count}</dd>
            <dt className="text-muted-foreground">{sortLabel}</dt>
            <dd className="font-semibold tabular-nums">{(item.score / 2).toFixed(2)}</dd>
          </dl>
        </li>
      ))}
    </ol>
  );
}
