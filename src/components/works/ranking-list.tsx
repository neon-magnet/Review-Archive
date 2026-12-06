import Link from "next/link";
import { TrendingUp } from "lucide-react";
import type { RankingRow } from "@/lib/data/works";
import { categoryLabel, type RankingKind } from "@/lib/constants";
import { formatScore } from "@/lib/rating";
import { cn } from "@/lib/utils";
import { ScoreDisplay } from "@/components/reviews/score";
import { WorkCover } from "./work-cover";
import { SampleBadge } from "./badges";

function rankTone(rank: number) {
  return cn(
    rank === 1 && "text-amber-300",
    rank === 2 && "text-zinc-300",
    rank === 3 && "text-orange-400",
    rank > 3 && "text-muted-foreground",
  );
}

/** コンパクトなランキング（トップページ用） */
export function CompactRankingList({ items, kind = "overall" }: { items: RankingRow[]; kind?: RankingKind | "most_reviewed" }) {
  return (
    <ol className="space-y-3">
      {items.map((item) => (
        <li key={item.id}>
          <Link href={`/works/${item.id}`} className="group flex items-center gap-3">
            <span className={cn("w-5 shrink-0 text-center text-sm font-black tabular-nums", rankTone(item.rank))}>{item.rank}</span>
            <WorkCover title={item.title} category={item.category} coverUrl={item.cover_image_url} size="xs" className="w-10 shrink-0 rounded-md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium group-hover:text-primary">{item.title}</p>
              <p className="text-xs text-muted-foreground">
                {categoryLabel(item.category)} ・{" "}
                {kind === "trending" || kind === "popular"
                  ? `活動 ${item.activity}`
                  : `平均 ${formatScore(item.score_avg)}（${item.review_count}件）`}
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** ランキングページ用の詳細リスト。平均点とレビュー数は常に分けて表示する */
export function RankingTable({ items, kind }: { items: RankingRow[]; kind: RankingKind | "most_reviewed" }) {
  return (
    <ol className="divide-y rounded-xl border bg-card">
      {items.map((item) => (
        <li key={item.id} className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4" data-testid="ranking-item">
          <span className={cn("w-8 shrink-0 text-center text-xl font-black tabular-nums", rankTone(item.rank))}>{item.rank}</span>
          <Link href={`/works/${item.id}`} className="w-12 shrink-0 sm:w-16">
            <WorkCover title={item.title} category={item.category} coverUrl={item.cover_image_url} size="sm" />
          </Link>
          <div className="min-w-0 flex-1 space-y-1">
            <Link href={`/works/${item.id}`} className="line-clamp-2 font-medium hover:text-primary">
              {item.title}
            </Link>
            <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {categoryLabel(item.category)}
              {item.release_date && <span>・ {item.release_date.slice(0, 4)}</span>}
              {item.is_sample && <SampleBadge compact className="text-[10px]" />}
            </p>
            <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground sm:hidden">
              <span>平均 {formatScore(item.score_avg)}</span>
              <span>{item.review_count}件</span>
            </p>
          </div>
          <dl className="hidden shrink-0 grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-right text-xs sm:grid">
            <dt className="text-muted-foreground">平均点</dt>
            <dd>
              <ScoreDisplay score={item.score_avg} size="sm" showMax={false} />
            </dd>
            <dt className="text-muted-foreground">レビュー数</dt>
            <dd className="font-semibold tabular-nums">{item.review_count}</dd>
            {(kind === "overall" || kind === "new") && (
              <>
                <dt className="text-muted-foreground" title="ベイズ平均（レビュー数で補正したスコア）">補正スコア</dt>
                <dd className="font-semibold tabular-nums">{formatScore(item.weighted_score, 2)}</dd>
              </>
            )}
            {(kind === "popular" || kind === "trending") && (
              <>
                <dt className="text-muted-foreground">活動量</dt>
                <dd className="inline-flex items-center justify-end gap-1 font-semibold tabular-nums">
                  {kind === "trending" && <TrendingUp className="size-3 text-emerald-400" />}
                  {item.activity}
                  {kind === "trending" && <span className="font-normal text-muted-foreground">（前期間 {item.previous_activity}）</span>}
                </dd>
              </>
            )}
          </dl>
        </li>
      ))}
    </ol>
  );
}
