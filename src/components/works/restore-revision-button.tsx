"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { restoreWorkRevision } from "@/app/actions/works";

/** 作品情報をこの版の内容に戻す（戻した操作も履歴に残る） */
export function RestoreRevisionButton({ workId, revisionId, label }: { workId: string; revisionId: string; label: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const restore = () =>
    startTransition(async () => {
      const res = await restoreWorkRevision(workId, revisionId);
      if (!res.ok) return void toast.error(res.error);
      toast.success("作品情報を戻しました");
      router.refresh();
    });
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={pending}>
          <Undo2 />
          この版に戻す
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>この版に戻しますか？</AlertDialogTitle>
          <AlertDialogDescription>
            作品情報（タイトル・説明・制作者・ジャンル・タグ・詳細項目など）を {label} の内容に戻します。現在の内容も履歴に残るため、あとから再び戻すこともできます。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>キャンセル</AlertDialogCancel>
          <AlertDialogAction onClick={restore}>戻す</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
