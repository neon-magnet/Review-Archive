"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { deleteMyAccount } from "@/app/actions/auth";

/** アカウント削除（ユーザー名の入力で確認） */
export function DeleteAccountButton({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [pending, startTransition] = useTransition();
  const matches = confirm.trim().toLowerCase() === username.toLowerCase();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!matches) return;
    startTransition(async () => {
      const res = await deleteMyAccount(confirm);
      // 成功時はサーバー側でトップページへリダイレクトされる
      if (res && !res.ok) toast.error(res.error);
    });
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) setConfirm("");
      }}
    >
      <AlertDialogTrigger asChild>
        <Button variant="destructive">アカウントを削除</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form onSubmit={submit} className="space-y-4">
          <AlertDialogHeader>
            <AlertDialogTitle>アカウントを削除しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              プロフィール・レビュー・コメント・いいね・ライブラリ・フォロー・通知・アップロードした画像（アバター・レビュー画像）がすべて削除され、元に戻せません。
              登録した作品は削除されず、登録者が匿名になります。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="confirm-username">
              確認のためユーザー名 <span className="font-mono">{username}</span> を入力してください
            </Label>
            <Input id="confirm-username" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" disabled={pending} />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel type="button" disabled={pending}>
              キャンセル
            </AlertDialogCancel>
            <Button type="submit" variant="destructive" disabled={!matches || pending}>
              {pending ? "削除中…" : "完全に削除する"}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
