import type { Metadata } from "next";
import Link from "next/link";
import { Award, CalendarRange } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, SectionHeader } from "@/components/layout/page-header";
import { TabLinks, buildHref } from "@/components/layout/tab-links";
import { CompactRankingList, RankingTable } from "@/components/works/ranking-list";
import { WorkCover } from "@/components/works/work-cover";
import { ScoreDisplay } from "@/components/reviews/score";
import { getCurrentUser } from "@/lib/data/auth";
import { getUserYearSummary, type YearWork } from "@/lib/data/stats";
import { getRankings, listCategories } from "@/lib/data/works";
import { categoryLabel } from "@/lib/constants";
import { formatScore } from "@/lib/rating";
import { currentJstYear } from "@/lib/stats";
import { firstParam } from "@/lib/utils";

export const metadata: Metadata = { title: "年間ベスト" };

function YearWorkList({ works, ranked }: { works: YearWork[]; ranked?: boolean }) {
  return (
    <ol className="space-y-2">
      {works.map((w, i) => (
        <li key={`${w.work_id}-${i}`} className="flex items-center gap-3 rounded-lg border bg-card p-2">
          {ranked && <span className="w-6 text-center text-sm font-bold tabular-nums text-muted-foreground">{i + 1}</span>}
          <Link href={`/works/${w.work_id}`} className="w-10 shrink-0">
            <WorkCover title={w.title} category={w.category} coverUrl={w.cover_image_url} size="xs" />
          </Link>
          <div className="min-w-0 flex-1">
            <Link href={w.review_id ? `/reviews/${w.review_id}` : `/works/${w.work_id}`} className="line-clamp-1 font-medium hover:text-primary">
              {w.title}
            </Link>
            <p className="text-xs text-muted-foreground">{categoryLabel(w.category)}</p>
          </div>
          <ScoreDisplay score={w.overall_score ?? w.score ?? null} digits={0} size="sm" />
        </li>
      ))}
    </ol>
  );
}

export default async function YearlyBestPage({ searchParams }: PageProps<"/rankings/yearly">) {
  const sp = await searchParams;
  const thisYear = currentJstYear();
  const yearRaw = Number(firstParam(sp.year));
  const year = Number.isInteger(yearRaw) && yearRaw >= 2000 && yearRaw <= thisYear ? yearRaw : thisYear;
  const tab = firstParam(sp.tab) === "me" ? "me" : "community";
  const [user, categories] = await Promise.all([getCurrentUser(), listCategories()]);
  const years = Array.from({ length: 6 }, (_, i) => thisYear - i);
  const href = (over: Record<string, string | undefined>) =>
    buildHref("/rankings/yearly", { year: year === thisYear ? undefined : String(year), tab: tab === "me" ? "me" : undefined, ...over });

  let content: React.ReactNode;
  if (tab === "community") {
    const [overall, byCategory] = await Promise.all([
      getRankings({ kind: "overall", period: "year", year, limit: 10 }),
      Promise.all(categories.map(async (c) => ({ c, items: await getRankings({ kind: "overall", period: "year", year, category: c.code, limit: 3 }) }))),
    ]);
    content =
      overall.length === 0 ? (
        <EmptyState icon={<Award />} title={`${year}年のレビューがまだ十分にありません`} description="対象期間に公開されたレビューから集計します。" />
      ) : (
        <div className="space-y-10">
          <section>
            <SectionHeader title={`${year}年 コミュニティ総合ベスト10`} />
            <RankingTable items={overall} kind="overall" />
          </section>
          <section>
            <SectionHeader title="カテゴリ別ベスト" />
            <div className="grid gap-6 sm:grid-cols-2">
              {byCategory.map(({ c, items }) => (
                <div key={c.code} className="rounded-xl border bg-card p-4">
                  <h3 className="mb-3 font-semibold">{c.name}</h3>
                  {items.length ? <CompactRankingList items={items} /> : <p className="text-sm text-muted-foreground">対象作品なし</p>}
                </div>
              ))}
            </div>
          </section>
        </div>
      );
  } else if (!user) {
    content = (
      <EmptyState
        title="ログインすると自分の年間ベストを確認できます"
        action={
          <Button asChild>
            <Link href={`/login?next=${encodeURIComponent(href({}))}`}>ログイン</Link>
          </Button>
        }
      />
    );
  } else {
    const summary = await getUserYearSummary(user.id, year);
    content =
      !summary || summary.review_count + summary.completed_count === 0 ? (
        <EmptyState icon={<Award />} title={`${year}年の記録がありません`} description="レビューを書いたり作品を完了にすると、年間ベストが作られます。" />
      ) : (
        <div className="space-y-10">
          <dl className="grid grid-cols-3 gap-3 text-center">
            {[
              ["レビュー", summary.review_count.toLocaleString("ja-JP")],
              ["完了した作品", summary.completed_count.toLocaleString("ja-JP")],
              ["平均評価", formatScore(summary.avg_score)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border bg-card p-4">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="text-2xl font-bold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <section>
            <SectionHeader title={`${year}年 マイベスト10`} />
            {summary.top10.length ? <YearWorkList works={summary.top10} ranked /> : <p className="text-sm text-muted-foreground">評価付きのレビューがありません</p>}
          </section>
          {summary.best_by_category.length > 0 && (
            <section>
              <SectionHeader title="カテゴリ別マイベスト" />
              <YearWorkList works={summary.best_by_category} />
            </section>
          )}
          {summary.completed.length > 0 && (
            <section>
              <SectionHeader title={`${year}年に完了した作品（${summary.completed.length}）`} />
              <YearWorkList works={summary.completed} />
            </section>
          )}
        </div>
      );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="年間ベスト" description="年は日本時間（1月1日〜12月31日）で区切っています" />
      <TabLinks
        label="年間ベストの種類"
        className="mb-4"
        items={[
          { href: buildHref("/rankings/yearly", { year: year === thisYear ? undefined : String(year) }), label: "コミュニティ", active: tab === "community" },
          { href: buildHref("/rankings/yearly", { year: year === thisYear ? undefined : String(year), tab: "me" }), label: "自分", active: tab === "me" },
        ]}
      />
      <div className="mb-6 flex flex-wrap items-center gap-2" role="group" aria-label="年">
        <CalendarRange className="size-4 text-muted-foreground" />
        {years.map((y) => (
          <Button key={y} asChild size="sm" variant={y === year ? "default" : "secondary"} className="rounded-full">
            <Link href={href({ year: y === thisYear ? undefined : String(y) })}>{y}年</Link>
          </Button>
        ))}
      </div>
      {content}
    </div>
  );
}
