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
import { LIBRARY_STATUSES, libraryStatusLabel, type CategoryInfo, type LibraryStatus } from "@/lib/constants";
import type { LibraryItem } from "@/lib/data/types";
import { setLibraryStatus, toggleFavorite } from "@/app/actions/library";
import { LibraryEditDialog } from "./library-edit-dialog";

/** ステータスのドロップダウン。選択すると即座に DB に保存する */
export function LibraryStatusMenu({
  workId,
  category,
  categories,
  status,
  compact,
}: {
  workId: string;
  category: string;
  categories?: CategoryInfo[];
  status: LibraryStatus | null;
  compact?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const setStatus = (next: LibraryStatus) =>
    startTransition(async () => {
      const res = await setLibraryStatus(workId, next);
      if (!res.ok) toast.error(res.error);
      else {
        toast.success(`「${libraryStatusLabel(next, category, categories)}」に設定しました`);
        router.refresh();
      }
    });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          className={cn("justify-between", compact ? "h-8 w-full text-xs" : "flex-1")}
          size={compact ? "sm" : "default"}
          variant={status ? "secondary" : "default"}
          disabled={pending}
          aria-label={status ? `ステータス: ${libraryStatusLabel(status, category, categories)}（変更）` : "ライブラリに追加"}
        >
          <span className="flex items-center gap-2 truncate">
            {status ? <Check /> : <BookmarkPlus />}
            {status ? libraryStatusLabel(status, category, categories) : "ライブラリに追加"}
          </span>
          <ChevronDown className="opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-(--radix-dropdown-menu-trigger-width)">
        <DropdownMenuLabel className="text-xs text-muted-foreground">ステータス</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {LIBRARY_STATUSES.map((s) => (
          <DropdownMenuItem key={s} onSelect={() => setStatus(s)}>
            <Check className={cn(status === s ? "opacity-100" : "opacity-0")} />
            {libraryStatusLabel(s, category, categories)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** 作品詳細ページのライブラリ操作（ステータス変更・お気に入り・詳細編集） */
export function LibraryControl({
  workId,
  workTitle,
  category,
  categories,
  item,
  isFavorite,
  note,
  isLoggedIn,
}: {
  workId: string;
  workTitle: string;
  category: string;
  categories: CategoryInfo[];
  item: LibraryItem | null;
  isFavorite: boolean;
  note: string | null;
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

  return (
    <div className="flex flex-col gap-2" data-testid="library-control">
      <div className="flex gap-2">
        <LibraryStatusMenu workId={workId} category={category} categories={categories} status={item?.status ?? null} />
        <Button
          variant="outline"
          size="icon"
          disabled={pending}
          aria-pressed={isFavorite}
          aria-label={isFavorite ? "お気に入りを解除" : "お気に入りに追加"}
          className={cn(isFavorite && "text-rose-400 hover:text-rose-400")}
          onClick={() =>
            startTransition(async () => {
              const res = await toggleFavorite(workId, !isFavorite);
              if (!res.ok) toast.error(res.error);
              else router.refresh();
            })
          }
        >
          <Heart className={cn(isFavorite && "fill-current")} />
        </Button>
      </div>
      <LibraryEditDialog
        workId={workId}
        workTitle={workTitle}
        category={category}
        categories={categories}
        item={item}
        isFavorite={isFavorite}
        note={note}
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
