import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, BookCheck, Heart, Library, MessageSquareText, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { TagList } from "@/components/works/tag-list";
import { RatingDistributionChart } from "@/components/stats/rating-distribution-chart";
import { MediaTypeBarChart, MediaTypePieChart, MonthlyActivityChart } from "@/components/stats/stats-charts";
import { requireUser } from "@/lib/data/auth";
import { getUserStats } from "@/lib/data/stats";
import { getMediaTypes } from "@/lib/data/media-types";
import { LIBRARY_STATUSES, LIBRARY_STATUS_LABELS, mediaTypeLabel } from "@/lib/constants";
import { formatRating, RATING_LABELS } from "@/lib/rating";
import { completionRate, mergeMonthlySeries, modeRating } from "@/lib/stats";

export const metadata: Metadata = { title: "統計・分析" };

function StatTile({ icon: Icon, label, value, sub }: { icon: typeof Star; label: string; value: string; sub?: string }) {
  return (
    <Card className="gap-2 py-4">
      <CardContent className="space-y-1 px-4">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Icon className="size-3.5" />
          {label}
        </p>
        <p className="text-2xl font-bold tabular-nums">{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

export default async function StatsPage() {
  const user = await requireUser("/stats");
  const [stats, mediaTypes] = await Promise.all([getUserStats(user.id), getMediaTypes()]);

  if (stats.library_count === 0 && stats.review_count === 0) {
    return (
      <>
        <PageHeader title="統計・分析" />
        <EmptyState
          icon={<BarChart3 />}
          title="まだデータがありません"
          description="作品をライブラリに追加したりレビューを投稿したりすると、ここに統計が表示されます。"
          action={
            <Button asChild>
              <Link href="/works">作品を探す</Link>
            </Button>
          }
        />
      </>
    );
  }

  const completed = stats.by_status.completed ?? 0;
  const monthly = mergeMonthlySeries({ reviews: stats.monthly_reviews, completed: stats.monthly_completed });
  const mediaData = stats.by_media_type.map((m) => ({
    name: mediaTypeLabel(m.media_type, mediaTypes),
    value: m.total,
    total: m.total,
    completed: m.completed,
  }));
  const mode = modeRating(stats.rating_distribution);
  const thisYear = monthly.filter((m) => m.month.startsWith(String(new Date().getUTCFullYear()))).reduce((s, m) => s + m.completed, 0);

  return (
    <div className="space-y-6">
      <PageHeader title="統計・分析" description="あなたの記録をデータで振り返ります" />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatTile icon={Library} label="ライブラリ" value={String(stats.library_count)} sub="登録作品" />
        <StatTile icon={BookCheck} label="完了" value={String(completed)} sub={`完了率 ${completionRate(completed, stats.library_count)}%`} />
        <StatTile icon={MessageSquareText} label="レビュー" value={String(stats.review_count)} />
        <StatTile icon={Star} label="平均評価" value={formatRating(stats.avg_rating)} sub="5点満点" />
        <StatTile icon={Heart} label="お気に入り" value={String(stats.favorite_count)} />
        <StatTile icon={BarChart3} label="今年の完了" value={String(thisYear)} sub={`${new Date().getUTCFullYear()}年`} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>月別の活動</CardTitle>
          <CardDescription>直近 12 ヶ月のレビュー投稿数と完了数</CardDescription>
        </CardHeader>
        <CardContent>
          <MonthlyActivityChart data={monthly} />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>ジャンル別の割合</CardTitle>
          </CardHeader>
          <CardContent>
            <MediaTypePieChart data={mediaData} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>ジャンル別の進捗</CardTitle>
          </CardHeader>
          <CardContent>
            <MediaTypeBarChart data={mediaData} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>評価の傾向</CardTitle>
            <CardDescription>
              {mode ? `最も多くつけた評価は ★${formatRating(mode)}（${RATING_LABELS[mode]}）` : "まだレビューがありません"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <RatingDistributionChart data={stats.rating_distribution} height={220} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>ステータス内訳</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {LIBRARY_STATUSES.map((s) => {
              const n = stats.by_status[s] ?? 0;
              const pct = stats.library_count ? (n / stats.library_count) * 100 : 0;
              return (
                <div key={s} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <Link href={`/library?status=${s}`} className="hover:text-primary">
                      {LIBRARY_STATUS_LABELS[s]}
                    </Link>
                    <span className="tabular-nums text-muted-foreground">{n}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {stats.top_tags.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>よく触れているタグ</CardTitle>
            <CardDescription>ライブラリの作品に多いタグ（上位10件）</CardDescription>
          </CardHeader>
          <CardContent>
            <TagList tags={stats.top_tags.map((t) => ({ name: t.name, work_count: t.count }))} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
