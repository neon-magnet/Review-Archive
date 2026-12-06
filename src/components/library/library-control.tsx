"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookmarkPlus, Check, ChevronDown, Heart, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LIBRARY_STATUSES, LIBRARY_STATUS_LABELS, type LibraryStatus } from "@/lib/constants";
import type { LibraryEntry } from "@/lib/data/types";
import { setLibraryStatus, toggleFavorite } from "@/app/actions/library";
import { LibraryEditDialog } from "./library-edit-dialog";

/** 作品詳細ページのライブラリ操作（ステータス変更・お気に入り・詳細編集） */
export function LibraryControl({
  workId,
  workTitle,
  entry,
  progressUnit,
  isLoggedIn,
}: {
  workId: string;
  workTitle: string;
  entry: LibraryEntry | null;
  progressUnit: string | null;
  isLoggedIn: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  if (!isLoggedIn) {
    return (
      <Button className="w-full" onClick={() => router.push(`/login?next=/works/${workId}`)}>
        <BookmarkPlus />
        ライブラリに追加
      </Button>
    );
  }

  const setStatus = (status: LibraryStatus) =>
    startTransition(async () => {
      const res = await setLibraryStatus(workId, status);
      if (!res.ok) toast.error(res.error);
      else {
        toast.success(`「${LIBRARY_STATUS_LABELS[status]}」に設定しました`);
        router.refresh();
      }
    });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button className="flex-1 justify-between" variant={entry ? "secondary" : "default"} disabled={pending}>
              <span className="flex items-center gap-2">
                {entry ? <Check /> : <BookmarkPlus />}
                {entry ? LIBRARY_STATUS_LABELS[entry.status] : "ライブラリに追加"}
              </span>
              <ChevronDown className="opacity-60" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-(--radix-dropdown-menu-trigger-width)">
            <DropdownMenuLabel className="text-xs text-muted-foreground">ステータス</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {LIBRARY_STATUSES.map((s) => (
              <DropdownMenuItem key={s} onSelect={() => setStatus(s)}>
                <Check className={cn(entry?.status === s ? "opacity-100" : "opacity-0")} />
                {LIBRARY_STATUS_LABELS[s]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          variant="outline"
          size="icon"
          disabled={pending}
          aria-pressed={entry?.is_favorite ?? false}
          aria-label={entry?.is_favorite ? "お気に入りを解除" : "お気に入りに追加"}
          className={cn(entry?.is_favorite && "text-rose-400 hover:text-rose-400")}
          onClick={() =>
            startTransition(async () => {
              const res = await toggleFavorite(workId, !entry?.is_favorite);
              if (!res.ok) toast.error(res.error);
              else router.refresh();
            })
          }
        >
          <Heart className={cn(entry?.is_favorite && "fill-current")} />
        </Button>
      </div>
      <LibraryEditDialog
        workId={workId}
        workTitle={workTitle}
        entry={entry}
        progressUnit={progressUnit}
        trigger={
          <Button variant="ghost" size="sm" className="text-muted-foreground">
            <SlidersHorizontal />
            進捗・日付・メモを編集
          </Button>
        }
      />
    </div>
  );
}
