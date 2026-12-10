import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { AnnouncementForm, RankingSettingsForm } from "@/components/admin/admin-forms";
import { getUsageStats } from "@/lib/data/admin";
import { getRankingSettings } from "@/lib/data/works";

export const metadata: Metadata = { title: "管理画面" };

export default async function AdminPage() {
  const [stats, settings] = await Promise.all([getUsageStats(), getRankingSettings()]);
  const items: Array<[string, number, string?]> = [
    ["ユーザー", stats.users, `7日間で +${stats.new_users_7d} / 停止中 ${stats.suspended_users}`],
    ["作品", stats.works, `外部取り込み ${stats.external_works} / サンプル ${stats.sample_works}`],
    ["レビュー", stats.reviews, `公開 ${stats.published_reviews} / 7日間で +${stats.reviews_7d}`],
    ["コメント", stats.comments, `7日間で +${stats.comments_7d}`],
    ["いいね", stats.likes],
    ["ライブラリ登録", stats.library_items],
    ["未対応の通報", stats.open_reports],
    ["タグ", stats.tags],
  ];
  return (
    <div className="space-y-6">
      <PageHeader title="利用状況" />
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map(([label, value, sub]) => (
          <div key={label} className="rounded-xl border bg-card p-4">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-2xl font-bold tabular-nums">{value.toLocaleString("ja-JP")}</dd>
            {sub && <dd className="text-xs text-muted-foreground">{sub}</dd>}
          </div>
        ))}
      </dl>
      {stats.daily && stats.daily.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">直近の推移（日本時間）</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="py-1 text-left">日付</th>
                  <th scope="col" className="py-1 text-right">新規ユーザー</th>
                  <th scope="col" className="py-1 text-right">レビュー</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {[...stats.daily].reverse().map((d) => (
                  <tr key={d.date}>
                    <td className="py-1">{d.date}</td>
                    <td className="py-1 text-right tabular-nums">{d.users}</td>
                    <td className="py-1 text-right tabular-nums">{d.reviews}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">ランキング設定</CardTitle>
          <CardDescription>ランキングの集計条件です。変更は即時に反映されます。</CardDescription>
        </CardHeader>
        <CardContent>
          <RankingSettingsForm
            defaults={{
              min_reviews: settings.min_reviews,
              high_rated_min_reviews: settings.high_rated_min_reviews,
              bayes_weight: Number(settings.bayes_weight),
              trending_days: settings.trending_days,
              new_release_days: settings.new_release_days,
            }}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">お知らせの送信</CardTitle>
          <CardDescription>利用停止中を除く全ユーザーに「運営からのお知らせ」通知を送信します。</CardDescription>
        </CardHeader>
        <CardContent>
          <AnnouncementForm />
        </CardContent>
      </Card>
    </div>
  );
}
