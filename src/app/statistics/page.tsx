import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, SectionHeader } from "@/components/layout/page-header";
import { TabLinks, buildHref } from "@/components/layout/tab-links";
import { WorkCover } from "@/components/works/work-cover";
import { ScoreDisplay } from "@/components/reviews/score";
import {
  AspectRadarChart,
  CategoryPieChart,
  MonthlyBarChart,
  ScoreDistributionChart,
  YearlyLineChart,
} from "@/components/stats/stats-charts";
import { getCurrentUser } from "@/lib/data/auth";
import { getCommunityStats, getUserStats } from "@/lib/data/stats";
import { STATS_PERIODS, type StatsPeriod } from "@/lib/constants";
import { formatScore } from "@/lib/rating";
import { completionRate, fillMonthlySeries, modeScore, statsPeriodMonths, statsPeriodStart } from "@/lib/stats";
import { firstParam } from "@/lib/utils";

export const metadata: Metadata = { title: "統計" };

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-2xl font-bold tabular-nums">{value}</dd>
      {sub && <dd className="mt-0.5 text-xs text-muted-foreground">{sub}</dd>}
    </div>
  );
}

function Panel({ title, children, empty }: { title: string; children: React.ReactNode; empty?: boolean }) {
  return (
    <section className="rounded-xl border bg-card p-4">
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      {empty ? <p className="py-10 text-center text-sm text-muted-foreground">この期間のデータはありません</p> : children}
    </section>
  );
}

export default async function StatisticsPage({ searchParams }: PageProps<"/statistics">) {
  const sp = await searchParams;
  const tab = firstParam(sp.tab) === "community" ? "community" : "me";
  const periodParam = firstParam(sp.period);
  const period: StatsPeriod = periodParam && periodParam in STATS_PERIODS ? (periodParam as StatsPeriod) : "365d";
  const from = statsPeriodStart(period);
  const user = await getCurrentUser();
  const href = (over: Record<string, string | undefined>) =>
    buildHref("/statistics", { tab: tab === "community" ? "community" : undefined, period: period === "365d" ? undefined : period, ...over });

  const header = (
    <>
      <PageHeader title="統計" description="期間の区切りは日本時間です" />
      <TabLinks
        label="統計の種類"
        className="mb-4"
        items={[
          { href: buildHref("/statistics", { period: period === "365d" ? undefined : period }), label: "自分の統計", active: tab === "me" },
          { href: buildHref("/statistics", { tab: "community", period: period === "365d" ? undefined : period }), label: "コミュニティ", active: tab === "community" },
        ]}
      />
      <div className="mb-6 flex flex-wrap gap-1" role="group" aria-label="期間">
        {(Object.keys(STATS_PERIODS) as StatsPeriod[]).map((p) => (
          <Button key={p} asChild size="sm" variant={p === period ? "default" : "secondary"} className="rounded-full">
            <Link href={href({ period: p === "365d" ? undefined : p })} aria-current={p === period ? "page" : undefined}>
              {STATS_PERIODS[p]}
            </Link>
          </Button>
        ))}
      </div>
    </>
  );

  if (tab === "community") {
    const c = await getCommunityStats(from);
    return (
      <div className="mx-auto max-w-5xl">
        {header}
        <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="登録ユーザー" value={c.users.toLocaleString("ja-JP")} sub={`期間内にアクティブ ${c.active_users.toLocaleString("ja-JP")} 人`} />
          <Stat label="作品" value={c.works.toLocaleString("ja-JP")} />
          <Stat label="レビュー（期間内）" value={c.reviews.toLocaleString("ja-JP")} sub={`今月 ${c.reviews_this_month.toLocaleString("ja-JP")} 件`} />
          <Stat label="平均評価" value={formatScore(c.avg_score)} />
        </dl>
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="カテゴリ別レビュー数" empty={c.by_category.every((x) => x.reviews === 0)}>
            <CategoryPieChart data={c.by_category.map((x) => ({ name: x.name, value: x.reviews }))} unit="件" />
          </Panel>
          <Panel title="評価の分布" empty={c.distribution.every((x) => x.count === 0)}>
            <ScoreDistributionChart data={c.distribution} />
          </Panel>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-5xl">
        {header}
        <EmptyState
          icon={<BarChart3 />}
          title="ログインすると自分の統計を確認できます"
          action={
            <Button asChild>
              <Link href="/login?next=/statistics">ログイン</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const s = await getUserStats(user.id, from);
  if (!s || (s.total_works === 0 && s.review_count === 0)) {
    return (
      <div className="mx-auto max-w-5xl">
        {header}
        <EmptyState
          icon={<BarChart3 />}
          title="この期間の記録がありません"
          description="作品をライブラリに追加したりレビューを書くと、統計が表示されます。"
          action={
            <Button asChild>
              <Link href="/explore">作品を探す</Link>
            </Button>
          }
        />
      </div>
    );
  }
  const monthly = fillMonthlySeries(s.monthly, statsPeriodMonths(period));
  const mode = modeScore(s.distribution);

  return (
    <div className="mx-auto max-w-5xl" data-testid="statistics">
      {header}
      <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="ライブラリの作品" value={s.total_works.toLocaleString("ja-JP")} />
        <Stat label="完了" value={s.completed_count.toLocaleString("ja-JP")} sub={`完了率 ${completionRate(s.completed_count, s.total_works)}%`} />
        <Stat label="レビュー" value={s.review_count.toLocaleString("ja-JP")} />
        <Stat label="平均評価" value={formatScore(s.avg_score)} sub={mode != null ? `最も多い評価 ${mode} 点` : undefined} />
      </dl>

      {(s.top_category || s.top_work) && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2">
          {s.top_category && (
            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">よく記録しているカテゴリ</p>
              <p className="mt-1 text-lg font-semibold">
                {s.top_category.name}
                <span className="ml-2 text-sm font-normal text-muted-foreground">{s.top_category.count} 作品</span>
              </p>
            </div>
          )}
          {s.top_work && (
            <Link href={`/reviews/${s.top_work.review_id}`} className="flex items-center gap-3 rounded-xl border bg-card p-4 hover:border-primary/50">
              <div className="w-10 shrink-0">
                <WorkCover title={s.top_work.title} category={s.top_work.category} coverUrl={s.top_work.cover_image_url} size="xs" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">期間内の最高評価</p>
                <p className="line-clamp-1 font-semibold">{s.top_work.title}</p>
              </div>
              <ScoreDisplay score={s.top_work.score} digits={0} size="md" />
            </Link>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={`月別のレビュー数・完了数（直近${monthly.length}か月）`} empty={monthly.every((m) => m.reviews === 0 && m.completed === 0)}>
          <MonthlyBarChart data={monthly} />
        </Panel>
        <Panel title="カテゴリ別の作品数" empty={s.by_category.every((x) => x.works === 0)}>
          <CategoryPieChart data={s.by_category.filter((x) => x.works > 0).map((x) => ({ name: x.name, value: x.works }))} />
        </Panel>
        <Panel title="自分の評価の分布" empty={s.distribution.every((x) => x.count === 0)}>
          <ScoreDistributionChart data={s.distribution} />
        </Panel>
        <Panel title="観点別の平均評価" empty={s.aspects.every((a) => a.count === 0)}>
          <AspectRadarChart data={s.aspects} />
        </Panel>
      </div>
      <div className="mt-4">
        <Panel title="年別の推移（全期間）" empty={s.yearly.length === 0}>
          <YearlyLineChart data={s.yearly} />
        </Panel>
      </div>

      <section className="mt-8">
        <SectionHeader title="カテゴリ別の内訳" />
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 text-left">カテゴリ</th>
                <th scope="col" className="px-3 py-2 text-right">作品</th>
                <th scope="col" className="px-3 py-2 text-right">完了</th>
                <th scope="col" className="px-3 py-2 text-right">レビュー</th>
                <th scope="col" className="px-3 py-2 text-right">平均評価</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {s.by_category.map((c) => (
                <tr key={c.category}>
                  <th scope="row" className="px-3 py-2 text-left font-medium">{c.name}</th>
                  <td className="px-3 py-2 text-right tabular-nums">{c.works}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{c.completed}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{c.reviews}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatScore(c.avg_score)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p className="mt-4 text-right text-sm">
        <Link href="/rankings/yearly?tab=me" className="text-primary hover:underline">
          自分の年間ベストを見る →
        </Link>
      </p>
    </div>
  );
}
