import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowLeft, GitFork, Scale } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { ScoreDisplay } from "@/components/reviews/score";
import { DeleteRelationButton, RelationEditor } from "@/components/works/relation-editor";
import { getCurrentUser } from "@/lib/data/auth";
import { getFranchiseRatingComparison, getWorkFranchise } from "@/lib/data/franchise";
import { getWork, getWorkRedirect, listCategories } from "@/lib/data/works";
import { describeRelation, sortFranchiseWorks, summarizeComparison } from "@/lib/franchise";
import { categoryLabel } from "@/lib/constants";

export async function generateMetadata({ params }: PageProps<"/works/[id]/franchise">): Promise<Metadata> {
  const { id } = await params;
  const work = await getWork(id);
  return { title: work ? `${work.title} のシリーズ・関連作品` : "作品が見つかりません" };
}

function Avg({ value, count }: { value: number | null; count: number }) {
  if (count === 0 || value == null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="tabular-nums">
      {value.toFixed(1)}
      <span className="ml-1 text-xs text-muted-foreground">（{count}人）</span>
    </span>
  );
}

export default async function WorkFranchisePage({ params }: PageProps<"/works/[id]/franchise">) {
  const { id } = await params;
  const work = await getWork(id);
  if (!work) {
    const target = await getWorkRedirect(id);
    if (target) permanentRedirect(`/works/${target}/franchise`);
    notFound();
  }
  const [franchise, comparison, categories, user] = await Promise.all([
    getWorkFranchise(work.id),
    getFranchiseRatingComparison(work.id),
    listCategories(),
    getCurrentUser(),
  ]);
  const canEditThis = !!user && !user.isSuspended && (user.id === work.created_by || user.isAdmin);
  const works = sortFranchiseWorks(
    franchise.works.length > 0 ? franchise.works : [],
    categories.map((c) => c.code),
  );
  const byId = new Map(franchise.works.map((w) => [w.id, w]));
  const comparisonById = new Map(comparison.map((c) => [c.relation_id, c]));
  const maxDepth = works.reduce((m, w) => Math.max(m, w.depth), 0);

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href={`/works/${work.id}`}>
          <ArrowLeft />
          {work.title}
        </Link>
      </Button>
      <PageHeader
        title="シリーズ・関連作品"
        description={`「${work.title}」とつながる原作・メディア化・続編などの作品と、作品ごとの評価の違いです。`}
      />

      {works.length === 0 ? (
        <EmptyState icon={<GitFork />} title="関連付けられた作品はまだありません" description="原作やアニメ化・続編などを関連付けると、シリーズ全体をまとめて表示します。" />
      ) : (
        <>
          <section aria-labelledby="franchise-works">
            <h2 id="franchise-works" className="mb-3 text-lg font-semibold">
              シリーズの作品（{works.length}作品）
            </h2>
            <ol className="space-y-4">
              {Array.from({ length: maxDepth + 1 }, (_, depth) => (
                <li key={depth}>
                  <p className="mb-2 text-xs text-muted-foreground">{depth === 0 ? "この作品" : `${depth} ステップ先`}</p>
                  <ul className="flex flex-wrap gap-2">
                    {works
                      .filter((w) => w.depth === depth)
                      .map((w) => (
                        <li key={w.id}>
                          <Link
                            href={`/works/${w.id}/franchise`}
                            className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-accent aria-[current=page]:border-primary"
                            aria-current={w.id === work.id ? "page" : undefined}
                          >
                            <Badge variant="outline">{categoryLabel(w.category, categories)}</Badge>
                            <span className="font-medium">{w.title}</span>
                            <ScoreDisplay score={w.score_avg} size="sm" label="平均評価" />
                            <span className="text-xs text-muted-foreground tabular-nums">{w.review_count}件</span>
                          </Link>
                        </li>
                      ))}
                  </ul>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="franchise-relations" className="space-y-3">
            <h2 id="franchise-relations" className="flex items-center gap-2 text-lg font-semibold">
              <Scale className="size-5" />
              関係ごとの評価の比較
            </h2>
            <p className="text-sm text-muted-foreground">
              「両方を評価」は同じユーザーが両方の作品に付けた点数の平均です。「片方のみ」はもう一方を評価していないユーザーの平均です（公開レビューのみで集計）。
            </p>
            {franchise.relations.map((r) => {
              const from = byId.get(r.from_work_id);
              const to = byId.get(r.to_work_id);
              const c = comparisonById.get(r.id);
              if (!from || !to) return null;
              const canDelete = !!user && (user.isAdmin || r.created_by === user.id || canEditThis);
              return (
                <Card key={r.id} data-testid="relation-card">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <CardTitle className="text-base">{describeRelation(r.type, from.title, to.title, from.category)}</CardTitle>
                        {(r.coverage || r.continuation) && (
                          <CardDescription>
                            {r.coverage}
                            {r.coverage && r.continuation && " ・ "}
                            {r.continuation && <strong className="font-semibold text-foreground">{r.continuation}</strong>}
                          </CardDescription>
                        )}
                      </div>
                      {canDelete && <DeleteRelationButton workId={work.id} relationId={r.id} />}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {c && (
                      <>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b text-left text-xs text-muted-foreground">
                                <th className="py-1.5 pr-3 font-normal">評価したユーザー</th>
                                <th className="py-1.5 pr-3 font-normal">{from.title}</th>
                                <th className="py-1.5 font-normal">{to.title}</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr className="border-b">
                                <th scope="row" className="py-1.5 pr-3 text-left font-normal">
                                  両方を評価
                                </th>
                                <td className="py-1.5 pr-3">
                                  <Avg value={c.both_from_avg} count={c.both_count} />
                                </td>
                                <td className="py-1.5">
                                  <Avg value={c.both_to_avg} count={c.both_count} />
                                </td>
                              </tr>
                              <tr>
                                <th scope="row" className="py-1.5 pr-3 text-left font-normal">
                                  片方のみ
                                </th>
                                <td className="py-1.5 pr-3">
                                  <Avg value={c.from_only_avg} count={c.from_only_count} />
                                </td>
                                <td className="py-1.5">
                                  <Avg value={c.to_only_avg} count={c.to_only_count} />
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                        <p className="text-sm" data-testid="comparison-summary">
                          {summarizeComparison(c, from.title, to.title)}
                        </p>
                      </>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </section>
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle>作品を関連付ける</CardTitle>
          <CardDescription>関連付けは、どちらかの作品の登録者または管理者が行えます。</CardDescription>
        </CardHeader>
        <CardContent>
          {canEditThis ? (
            <RelationEditor workId={work.id} workTitle={work.title} />
          ) : (
            <p className="text-sm text-muted-foreground">
              {user ? "この作品の登録者ではないため、ここからは関連付けできません。相手の作品を登録した場合は、その作品のページから関連付けてください。" : "関連付けるにはログインしてください。"}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
