import type { Metadata } from "next";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { TabLinks, buildHref } from "@/components/layout/tab-links";
import { RankingTable } from "@/components/works/ranking-list";
import { getRankings, type RankingPeriod, type RankingSort } from "@/lib/data/stats";
import { getMediaTypes } from "@/lib/data/media-types";
import { firstParam } from "@/lib/utils";

export const metadata: Metadata = { title: "ランキング" };

const PERIODS: Record<RankingPeriod, string> = { all: "全期間", year: "年間", month: "月間", week: "週間" };
const SORTS: Record<RankingSort, { label: string; description: string; scoreLabel: string }> = {
  score: {
    label: "総合",
    description: "レビュー数を加味した補正平均（ベイズ平均）で順位付けしています。",
    scoreLabel: "総合スコア",
  },
  rating: { label: "高評価", description: "平均評価の高い順です（最低レビュー数を満たす作品のみ）。", scoreLabel: "総合スコア" },
  popular: { label: "話題", description: "期間内のレビュー数が多い順です。", scoreLabel: "総合スコア" },
};

export default async function RankingsPage({ searchParams }: PageProps<"/rankings">) {
  const sp = await searchParams;
  const type = firstParam(sp.type) || undefined;
  const periodParam = firstParam(sp.period);
  const period: RankingPeriod = periodParam && periodParam in PERIODS ? (periodParam as RankingPeriod) : "all";
  const sortParam = firstParam(sp.sort);
  const sort: RankingSort = sortParam && sortParam in SORTS ? (sortParam as RankingSort) : "score";
  const minReviews = period === "all" ? 2 : 1;

  const [mediaTypes, items] = await Promise.all([
    getMediaTypes(),
    getRankings({ mediaType: type, period, sort, minReviews, limit: 50 }),
  ]);
  const params = (over: Record<string, string | undefined>) =>
    buildHref("/rankings", { type, period: period === "all" ? undefined : period, sort: sort === "score" ? undefined : sort, ...over });

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="ランキング" description={SORTS[sort].description} />
      <TabLinks
        label="ランキングの種類"
        className="mb-4"
        items={(Object.keys(SORTS) as RankingSort[]).map((s) => ({
          href: params({ sort: s === "score" ? undefined : s }),
          label: SORTS[s].label,
          active: s === sort,
        }))}
      />
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[{ code: "", name: "すべて" }, ...mediaTypes].map((m) => (
            <Button key={m.code || "all"} asChild size="sm" variant={(type ?? "") === m.code ? "default" : "secondary"} className="rounded-full">
              <Link href={params({ type: m.code || undefined })}>{m.name}</Link>
            </Button>
          ))}
        </div>
        <div className="flex gap-1 rounded-lg bg-muted p-1" role="group" aria-label="期間">
          {(Object.keys(PERIODS) as RankingPeriod[]).map((p) => (
            <Link
              key={p}
              href={params({ period: p === "all" ? undefined : p })}
              aria-current={p === period ? "true" : undefined}
              className={`rounded-md px-3 py-1 text-xs font-medium ${p === period ? "bg-background text-foreground shadow" : "text-muted-foreground hover:text-foreground"}`}
            >
              {PERIODS[p]}
            </Link>
          ))}
        </div>
      </div>
      {items.length === 0 ? (
        <EmptyState icon={<Trophy />} title="ランキング対象の作品がありません" description="期間やジャンルを変えてお試しください。" />
      ) : (
        <RankingTable items={items} sortLabel={SORTS[sort].scoreLabel} />
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        ※ {period === "all" ? `レビュー ${minReviews} 件以上の作品が対象です。` : "期間内に投稿されたレビューで集計しています。"}
      </p>
    </div>
  );
}
