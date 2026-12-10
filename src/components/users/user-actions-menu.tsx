"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, EllipsisVertical, Flag, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toggleBlock, toggleMute } from "@/app/actions/social";
import { ReportDialog } from "@/components/reviews/report-button";

/** プロフィールの「…」メニュー: ミュート・ブロック・通報 */
export function UserActionsMenu({
  userId,
  displayName,
  isBlocking,
  isMuting,
}: {
  userId: string;
  displayName: string;
  isBlocking: boolean;
  isMuting: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, message: string) =>
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) toast.error(res.error ?? "操作に失敗しました");
      else {
        toast.success(message);
        router.refresh();
      }
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" disabled={pending} aria-label="その他の操作">
            <EllipsisVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => run(() => toggleMute(userId, !isMuting), isMuting ? "ミュートを解除しました" : "ミュートしました")}>
            <VolumeX />
            {isMuting ? "ミュートを解除" : "ミュートする"}
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onSelect={() => (isBlocking ? run(() => toggleBlock(userId, false), "ブロックを解除しました") : setConfirmBlock(true))}
          >
            <Ban />
            {isBlocking ? "ブロックを解除" : "ブロックする"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setReportOpen(true)}>
            <Flag />
            通報する
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={confirmBlock} onOpenChange={setConfirmBlock}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{displayName} さんをブロックしますか？</AlertDialogTitle>
            <AlertDialogDescription>
              相互のフォローが解除され、お互いのレビューへのいいね・コメントやフォローができなくなります。相手のレビューはあなたに表示されなくなります。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction onClick={() => run(() => toggleBlock(userId, true), "ブロックしました")}>ブロックする</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <ReportDialog targetType="user" targetId={userId} open={reportOpen} onOpenChange={setReportOpen} />
    </>
  );
}
