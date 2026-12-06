import type { Metadata } from "next";
import Link from "next/link";
import { Flag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { TabLinks } from "@/components/layout/tab-links";
import { ReportActions } from "@/components/admin/admin-forms";
import { adminListReports, type ReportStatus } from "@/lib/data/admin";
import { REPORT_REASONS } from "@/lib/constants";
import { firstParam, formatRelativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "通報管理" };

const STATUSES: Record<ReportStatus, string> = { open: "未対応", resolved: "対応済み", dismissed: "却下" };
const TARGETS: Record<string, string> = { review: "レビュー", comment: "コメント", user: "ユーザー", work: "作品" };

export default async function AdminReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const s = firstParam((await searchParams).status);
  const status: ReportStatus = s && s in STATUSES ? (s as ReportStatus) : "open";
  const reports = await adminListReports(status);
  return (
    <div className="space-y-4">
      <PageHeader title="通報管理" />
      <TabLinks
        label="通報の状態"
        items={(Object.keys(STATUSES) as ReportStatus[]).map((k) => ({
          href: k === "open" ? "/admin/reports" : `/admin/reports?status=${k}`,
          label: STATUSES[k],
          active: k === status,
        }))}
      />
      {reports.length === 0 ? (
        <EmptyState icon={<Flag />} title={`${STATUSES[status]}の通報はありません`} />
      ) : (
        <ul className="space-y-3">
          {reports.map((r) => (
            <li key={r.id} className="space-y-2 rounded-xl border bg-card p-4" data-testid="report">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="secondary">{TARGETS[r.target_type] ?? r.target_type}</Badge>
                <span className="font-medium text-foreground">{REPORT_REASONS[r.reason] ?? r.reason}</span>
                <span>通報者 @{r.reporter_username ?? "不明"}</span>
                <time dateTime={r.created_at}>{formatRelativeTime(r.created_at)}</time>
              </div>
              {r.target_preview ? (
                <blockquote className="line-clamp-3 border-l-2 pl-3 text-sm whitespace-pre-wrap">{r.target_preview}</blockquote>
              ) : (
                <p className="text-sm text-muted-foreground">（対象は削除済みです）</p>
              )}
              {r.details && <p className="text-sm text-muted-foreground">詳細: {r.details}</p>}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {r.target_link && r.target_preview ? (
                  <Link href={r.target_link} className="text-sm text-primary hover:underline">
                    対象を開く
                  </Link>
                ) : (
                  <span />
                )}
                {status === "open" && <ReportActions reportId={r.id} targetType={r.target_type} targetId={r.target_id} />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
