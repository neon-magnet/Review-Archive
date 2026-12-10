import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/layout/page-header";
import { Pagination } from "@/components/layout/pagination";
import { SuspendButton } from "@/components/admin/admin-forms";
import { adminListUsers } from "@/lib/data/admin";
import { getCurrentUser } from "@/lib/data/auth";
import { clampPage, firstParam, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "ユーザー管理" };

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  const sp = await searchParams;
  const q = firstParam(sp.q)?.trim().slice(0, 100) || undefined;
  const page = clampPage(firstParam(sp.page));
  const [me, result] = await Promise.all([getCurrentUser(), adminListUsers(q, page)]);
  return (
    <div className="space-y-4">
      <PageHeader title="ユーザー管理" description={`${result.total.toLocaleString("ja-JP")} 人`} />
      <form className="flex max-w-md gap-2" role="search">
        <Input name="q" defaultValue={q} placeholder="ユーザー名・表示名・メールで検索" aria-label="ユーザー検索" />
        <Button type="submit" variant="secondary">
          検索
        </Button>
      </form>
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2 text-left">ユーザー</th>
              <th scope="col" className="px-3 py-2 text-left">メール</th>
              <th scope="col" className="px-3 py-2 text-right">レビュー</th>
              <th scope="col" className="px-3 py-2 text-right">被通報</th>
              <th scope="col" className="px-3 py-2 text-left">登録 / 最終ログイン</th>
              <th scope="col" className="px-3 py-2 text-right">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {result.items.map((u) => (
              <tr key={u.id} className={u.suspended_at ? "bg-destructive/5" : undefined}>
                <td className="px-3 py-2">
                  <Link href={`/users/${u.username}`} className="font-medium hover:text-primary">
                    {u.display_name}
                  </Link>
                  <span className="ml-1 text-xs text-muted-foreground">@{u.username}</span>
                  {u.role === "admin" && <Badge className="ml-2">管理者</Badge>}
                  {u.suspended_at && (
                    <p className="text-xs text-destructive">
                      停止中（{formatDate(u.suspended_at)}）{u.suspended_reason && `: ${u.suspended_reason}`}
                    </p>
                  )}
                </td>
                <td className="px-3 py-2 text-xs text-muted-foreground">{u.email}</td>
                <td className="px-3 py-2 text-right tabular-nums">{u.review_count}</td>
                <td className="px-3 py-2 text-right tabular-nums">{u.report_count}</td>
                <td className="px-3 py-2 text-xs text-muted-foreground">
                  {formatDate(u.created_at)}
                  <br />
                  {u.last_sign_in_at ? formatDate(u.last_sign_in_at) : "—"}
                </td>
                <td className="px-3 py-2 text-right">
                  {u.id !== me?.id && u.role !== "admin" && <SuspendButton userId={u.id} suspended={!!u.suspended_at} username={u.username} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={result.page} pageSize={result.pageSize} total={result.total} basePath="/admin/users" params={{ q }} />
    </div>
  );
}
