import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, GitMerge } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/layout/page-header";
import { CategoryBadge } from "@/components/works/badges";
import { MergeWorksButton } from "@/components/admin/admin-forms";
import { adminDuplicateCandidates, extractWorkId } from "@/lib/data/admin";
import { getWork, listWorkRedirects } from "@/lib/data/works";
import type { WorkDetail } from "@/lib/data/types";
import { firstParam, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "作品の統合" };

function WorkSummary({ label, work }: { label: string; work: WorkDetail }) {
  return (
    <Card className="flex-1">
      <CardHeader>
        <p className="text-xs text-muted-foreground">{label}</p>
        <CardTitle className="text-base">
          <Link href={`/works/${work.id}`} className="hover:text-primary hover:underline" target="_blank">
            {work.title}
          </Link>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <CategoryBadge category={work.category} />
          <span className="text-muted-foreground">{formatDate(work.release_date)}</span>
        </div>
        {work.original_title && <p className="text-muted-foreground">原題: {work.original_title}</p>}
        <p className="text-muted-foreground">{work.creators.map((c) => c.name).join("、") || "制作者未登録"}</p>
        <dl className="grid grid-cols-3 gap-2 text-center">
          <div>
            <dt className="text-xs text-muted-foreground">レビュー</dt>
            <dd className="font-semibold tabular-nums">{work.stats.review_count}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">ライブラリ</dt>
            <dd className="font-semibold tabular-nums">{work.stats.library_count}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">お気に入り</dt>
            <dd className="font-semibold tabular-nums">{work.stats.favorite_count}</dd>
          </div>
        </dl>
        <p className="font-mono text-xs break-all text-muted-foreground">{work.id}</p>
      </CardContent>
    </Card>
  );
}

export default async function AdminWorksPage({ searchParams }: PageProps<"/admin/works">) {
  const sp = await searchParams;
  const sourceRaw = firstParam(sp.source)?.slice(0, 300);
  const targetRaw = firstParam(sp.target)?.slice(0, 300);
  const sourceId = extractWorkId(sourceRaw);
  const targetId = extractWorkId(targetRaw);
  const [source, target, candidates, redirects] = await Promise.all([
    sourceId ? getWork(sourceId) : null,
    targetId ? getWork(targetId) : null,
    adminDuplicateCandidates(),
    listWorkRedirects({ limit: 20 }),
  ]);
  const submitted = Boolean(sourceRaw || targetRaw);
  const error = !submitted
    ? null
    : !source || !target
      ? "作品が見つかりません。作品ページの URL または ID を入力してください。"
      : source.id === target.id
        ? "統合元と統合先には異なる作品を指定してください。"
        : null;

  return (
    <div className="space-y-6">
      <PageHeader title="作品の統合" description="重複登録された作品を 1 つにまとめます。統合元の旧 URL は統合先へ転送されます。" />

      <Card>
        <CardContent className="pt-6">
          <form className="grid gap-4 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="source">統合元（削除される作品）</Label>
              <Input id="source" name="source" defaultValue={sourceRaw} placeholder="作品 URL または ID" />
            </div>
            <ArrowRight className="hidden size-5 text-muted-foreground sm:mb-2 sm:block" aria-hidden />
            <div className="space-y-1.5">
              <Label htmlFor="target">統合先（残す作品）</Label>
              <Input id="target" name="target" defaultValue={targetRaw} placeholder="作品 URL または ID" />
            </div>
            <Button type="submit" variant="secondary">
              確認する
            </Button>
          </form>
        </CardContent>
      </Card>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {source && target && !error && (
        <section aria-label="統合の確認" className="space-y-4">
          {source.category !== target.category && (
            <p className="rounded-md border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-sm text-amber-200">
              カテゴリが異なります。同じ作品であることを確認してください。
            </p>
          )}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <WorkSummary label="統合元（削除）" work={source} />
            <ArrowRight className="mx-auto size-5 rotate-90 text-muted-foreground sm:rotate-0" aria-hidden />
            <WorkSummary label="統合先（残す）" work={target} />
          </div>
          <div className="flex flex-wrap gap-2">
            <MergeWorksButton sourceId={source.id} targetId={target.id} sourceTitle={source.title} targetTitle={target.title} />
            <Button asChild variant="outline">
              <Link href={`/admin/works?source=${target.id}&target=${source.id}`}>統合の向きを入れ替える</Link>
            </Button>
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">重複の候補</h2>
        <p className="text-sm text-muted-foreground">同じカテゴリでタイトル（表記ゆれを正規化）が一致・類似する作品の組です。</p>
        {candidates.length === 0 ? (
          <p className="text-sm text-muted-foreground">候補はありません</p>
        ) : (
          <ul className="divide-y rounded-xl border text-sm">
            {candidates.map((c) => (
              <li key={`${c.a_id}-${c.b_id}`} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <CategoryBadge category={c.category} />
                <span>{c.a_title}</span>
                <span className="text-muted-foreground">/</span>
                <span>{c.b_title}</span>
                <span className="text-xs text-muted-foreground">類似度 {Number(c.similarity).toFixed(2)}</span>
                <Button asChild size="sm" variant="ghost" className="ml-auto">
                  <Link href={`/admin/works?source=${c.b_id}&target=${c.a_id}`}>
                    <GitMerge />
                    確認
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">最近の統合</h2>
        {redirects.length === 0 ? (
          <p className="text-sm text-muted-foreground">まだ統合した作品はありません</p>
        ) : (
          <ul className="divide-y rounded-xl border text-sm">
            {redirects.map((r) => (
              <li key={r.source_id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <span className="text-muted-foreground line-through">{r.source_title}</span>
                <ArrowRight className="size-4 text-muted-foreground" aria-label="統合先" />
                {r.target ? (
                  <Link href={`/works/${r.target.id}`} className="hover:text-primary hover:underline">
                    {r.target.title}
                  </Link>
                ) : (
                  "（削除済み）"
                )}
                <span className="ml-auto text-xs text-muted-foreground">{formatDate(r.merged_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
