import type { Metadata } from "next";
import Link from "next/link";
import { CalendarRange, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { TabLinks, buildHref } from "@/components/layout/tab-links";
import { RankingTable } from "@/components/works/ranking-list";
import { getRankingSettings, getRankings, listCategories } from "@/lib/data/works";
import { RANKING_KINDS, RANKING_PERIODS, type RankingKind, type RankingPeriod } from "@/lib/constants";
import { firstParam } from "@/lib/utils";

export const metadata: Metadata = { title: "ランキング" };

/** 期間を持たないランキング（急上昇は直近 N 日、新作は公開日基準） */
const PERIODLESS: RankingKind[] = ["trending", "new"];

function describe(kind: RankingKind, s: Awaited<ReturnType<typeof getRankingSettings>>): string {
  switch (kind) {
    case "overall":
      return `ベイズ平均（補正平均）で順位付けしています。平均点にコミュニティ全体の平均を重み ${s.bayes_weight} 件分加えて補正するため、レビューが少ない作品が極端な順位になりにくくなっています。対象はレビュー ${s.min_reviews} 件以上の作品です。`;
    case "high_rated":
      return `平均評価の高い順です。レビュー ${s.high_rated_min_reviews} 件以上の作品のみが対象です。`;
    case "popular":
      return "期間内にライブラリ登録・レビュー・お気に入りされた数（人気度）の多い順です。";
    case "trending":
      return `直近 ${s.trending_days} 日間の活動量（レビュー・ライブラリ登録）が、その前の ${s.trending_days} 日間と比べて伸びている作品です。`;
    case "new":
      return `公開から ${s.new_release_days} 日以内の作品を、ベイズ平均で順位付けしています。`;
    case "most_reviewed":
      return "期間内に公開されたレビュー数の多い順です。";
  }
}

export default async function RankingsPage({ searchParams }: PageProps<"/rankings">) {
  const sp = await searchParams;
  const category = firstParam(sp.category) || undefined;
  const kindParam = firstParam(sp.kind);
  const kind: RankingKind = kindParam && kindParam in RANKING_KINDS ? (kindParam as RankingKind) : "overall";
  const periodParam = firstParam(sp.period);
  const period: RankingPeriod =
    !PERIODLESS.includes(kind) && periodParam && periodParam in RANKING_PERIODS ? (periodParam as RankingPeriod) : "all";

  const [categories, settings, items] = await Promise.all([
    listCategories(),
    getRankingSettings(),
    getRankings({ kind, period, category, limit: 50 }),
  ]);
  const href = (over: Record<string, string | undefined>) =>
    buildHref("/rankings", {
      kind: kind === "overall" ? undefined : kind,
      period: period === "all" ? undefined : period,
      category,
      ...over,
    });

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="ランキング"
        description="コミュニティのレビューとライブラリから集計しています（期間は日本時間）"
        actions={
          <Button asChild variant="secondary">
            <Link href="/rankings/yearly">
              <CalendarRange />
              年間ベスト
            </Link>
          </Button>
        }
      />
      <TabLinks
        label="ランキングの種類"
        className="mb-4"
        items={(Object.keys(RANKING_KINDS) as RankingKind[]).map((k) => ({
          href: buildHref("/rankings", { kind: k === "overall" ? undefined : k, category }),
          label: RANKING_KINDS[k],
          active: k === kind,
        }))}
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="カテゴリ">
          {[{ code: "", name: "すべて" }, ...categories].map((m) => (
            <Button key={m.code || "all"} asChild size="sm" variant={(category ?? "") === m.code ? "default" : "secondary"} className="shrink-0 rounded-full">
              <Link href={href({ category: m.code || undefined })}>{m.name}</Link>
            </Button>
          ))}
        </div>
        {!PERIODLESS.includes(kind) && (
          <div className="flex shrink-0 gap-1 rounded-lg bg-muted/40 p-1" role="group" aria-label="期間">
            {(Object.keys(RANKING_PERIODS) as RankingPeriod[]).map((p) => (
              <Button key={p} asChild size="sm" variant={p === period ? "default" : "ghost"} className="h-7 px-3 text-xs">
                <Link href={href({ period: p === "all" ? undefined : p })} aria-current={p === period ? "page" : undefined}>
                  {RANKING_PERIODS[p]}
                </Link>
              </Button>
            ))}
          </div>
        )}
      </div>
      <p className="mb-6 rounded-lg border bg-muted/20 p-3 text-xs leading-relaxed text-muted-foreground" data-testid="ranking-method">
        {describe(kind, settings)}
      </p>
      {items.length === 0 ? (
        <EmptyState
          icon={<Trophy />}
          title="ランキング対象の作品がありません"
          description="条件を満たすレビューが集まると、ここにランキングが表示されます。"
        />
      ) : (
        <RankingTable items={items} kind={kind} />
      )}
    </div>
  );
}
