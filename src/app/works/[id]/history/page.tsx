import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowLeft, GitMerge, History } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { getWork, getWorkRedirect, getWorkRevisions, listCategories, listWorkRedirects } from "@/lib/data/works";
import { diffWorkSnapshots } from "@/lib/work-diff";
import { getCurrentUser } from "@/lib/data/auth";
import { RestoreRevisionButton } from "@/components/works/restore-revision-button";
import { formatDate } from "@/lib/utils";

const ACTION_LABELS = { create: "登録", update: "編集", merge: "統合", restore: "差し戻し" } as const;

export async function generateMetadata({ params }: PageProps<"/works/[id]/history">): Promise<Metadata> {
  const { id } = await params;
  const work = await getWork(id);
  return { title: work ? `${work.title} の編集履歴` : "作品が見つかりません" };
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("ja-JP", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tokyo" }).format(new Date(value));
}

function Value({ text }: { text: string }) {
  if (!text) return <span className="text-muted-foreground italic">（なし）</span>;
  return <span className="break-words whitespace-pre-wrap">{text.length > 400 ? `${text.slice(0, 400)}…` : text}</span>;
}

export default async function WorkHistoryPage({ params }: PageProps<"/works/[id]/history">) {
  const { id } = await params;
  const work = await getWork(id);
  if (!work) {
    const target = await getWorkRedirect(id);
    if (target) permanentRedirect(`/works/${target}/history`);
    notFound();
  }
  const [revisions, merged, categories, user] = await Promise.all([
    getWorkRevisions(work.id),
    listWorkRedirects({ targetId: work.id }),
    listCategories(),
    getCurrentUser(),
  ]);
  const canEdit = !!user && !user.isSuspended && (user.id === work.created_by || user.isAdmin);
  const categoryLabels = Object.fromEntries(categories.map((c) => [c.code, c.name]));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href={`/works/${work.id}`}>
          <ArrowLeft />
          {work.title}
        </Link>
      </Button>
      <PageHeader title="編集履歴" description={`「${work.title}」の作品情報の変更履歴です（新しい順・最大 50 件）。`} />

      {merged.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <GitMerge className="size-4" />
              この作品に統合された作品
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm">
              {merged.map((m) => (
                <li key={m.source_id}>
                  {m.source_title} <span className="text-muted-foreground">（{formatDate(m.merged_at)}）</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {revisions.length === 0 ? (
        <EmptyState icon={<History />} title="編集履歴はまだありません" />
      ) : (
        <ol className="space-y-4" data-testid="work-history">
          {revisions.map((rev, i) => {
            const previous = revisions[i + 1]?.snapshot ?? null;
            const changes = diffWorkSnapshots(previous, rev.snapshot, { categories: categoryLabels });
            return (
              <li key={rev.id}>
                <Card>
                  <CardHeader className="gap-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <Badge variant={rev.action === "merge" ? "secondary" : "outline"}>{ACTION_LABELS[rev.action]}</Badge>
                      <time dateTime={rev.created_at} className="text-muted-foreground">
                        {formatDateTime(rev.created_at)}
                      </time>
                      <span className="text-muted-foreground">
                        {rev.editor ? (
                          <Link href={`/users/${rev.editor.username}`} className="hover:underline">
                            @{rev.editor.username}
                          </Link>
                        ) : (
                          "（不明なユーザー）"
                        )}
                      </span>
                    </div>
                    {rev.note && <p className="text-sm">{rev.note}</p>}
                    {canEdit && i > 0 && (
                      <div>
                        <RestoreRevisionButton workId={work.id} revisionId={rev.id} label={formatDateTime(rev.created_at)} />
                      </div>
                    )}
                  </CardHeader>
                  <CardContent>
                    {changes.length === 0 ? (
                      <p className="text-sm text-muted-foreground">項目の変更はありません</p>
                    ) : previous === null ? (
                      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                        {changes.map((c) => (
                          <div key={c.field} className="contents">
                            <dt className="text-muted-foreground">{c.label}</dt>
                            <dd>
                              <Value text={c.after} />
                            </dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <table className="w-full table-fixed text-sm">
                        <caption className="sr-only">変更された項目</caption>
                        <thead>
                          <tr className="text-left text-xs text-muted-foreground">
                            <th scope="col" className="w-28 pb-1 font-normal">項目</th>
                            <th scope="col" className="pb-1 font-normal">変更前</th>
                            <th scope="col" className="pb-1 font-normal">変更後</th>
                          </tr>
                        </thead>
                        <tbody>
                          {changes.map((c) => (
                            <tr key={c.field} className="border-t align-top">
                              <th scope="row" className="py-1.5 pr-2 text-left font-normal text-muted-foreground">
                                {c.label}
                              </th>
                              <td className="py-1.5 pr-2 text-red-300/90">
                                <Value text={c.before} />
                              </td>
                              <td className="py-1.5 text-emerald-300/90">
                                <Value text={c.after} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
