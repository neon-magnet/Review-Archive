import Link from "next/link";
import type { ActivityItem } from "@/lib/data/types";
import { libraryStatusLabel, type CategoryInfo } from "@/lib/constants";
import { formatRelativeTime } from "@/lib/utils";
import { UserAvatar } from "@/components/users/user-avatar";
import { WorkCover } from "@/components/works/work-cover";

function describe(item: ActivityItem, categories?: CategoryInfo[]): string {
  const label = (s: ActivityItem["to_status"]) => (s ? `「${libraryStatusLabel(s, item.work.category, categories)}」` : "");
  switch (item.type) {
    case "added":
      return `ライブラリに${label(item.to_status) || "追加"}${item.to_status ? "で追加" : ""}しました`;
    case "progress":
      return item.progress != null ? `進捗を ${item.progress}% に更新しました` : "進捗を更新しました";
    case "note":
      return "記録を更新しました";
    default:
      return `ステータスを${label(item.to_status)}に変更しました`;
  }
}

/** ライブラリの活動履歴（ステータス変更・進捗更新など） */
export function ActivityList({ items, categories, showUser = true }: { items: ActivityItem[]; categories?: CategoryInfo[]; showUser?: boolean }) {
  return (
    <ul className="divide-y rounded-xl border bg-card" data-testid="activity-list">
      {items.map((a) => (
        <li key={a.id} className="flex items-center gap-3 p-3">
          {showUser && (
            <Link href={`/users/${a.user.username}`} className="shrink-0" aria-label={a.user.display_name}>
              <UserAvatar user={a.user} className="size-8" />
            </Link>
          )}
          <p className="min-w-0 flex-1 text-sm">
            {showUser && (
              <Link href={`/users/${a.user.username}`} className="font-medium hover:text-primary">
                {a.user.display_name}
              </Link>
            )}
            {showUser && " さんが "}
            <Link href={`/works/${a.work.id}`} className="font-medium text-primary hover:underline">
              {a.work.title}
            </Link>
            {" の"}
            {describe(a, categories)}
            <time className="ml-2 text-xs text-muted-foreground" dateTime={a.created_at}>
              {formatRelativeTime(a.created_at)}
            </time>
          </p>
          <Link href={`/works/${a.work.id}`} className="w-8 shrink-0">
            <WorkCover title={a.work.title} category={a.work.category} coverUrl={a.work.cover_image_url} size="xs" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
