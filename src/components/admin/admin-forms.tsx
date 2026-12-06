"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import {
  adminDeleteComment,
  adminDeleteReview,
  adminDeleteTag,
  broadcastAnnouncement,
  mergeWorks,
  resolveReport,
  setUserSuspension,
  updateRankingSettings,
  type RankingSettingsValues,
} from "@/app/actions/admin";
type AnyResult = { ok: true } | { ok: false; error: string };

function useAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<AnyResult>, success: string, after?: () => void) =>
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) return void toast.error(res.error);
      toast.success(success);
      after?.();
      router.refresh();
    });
  return { pending, run };
}

/** 確認ダイアログ付きの危険な操作ボタン */
export function ConfirmActionButton({
  label,
  title,
  description,
  action,
  success,
  variant = "destructive",
}: {
  label: string;
  title: string;
  description: string;
  action: () => Promise<AnyResult>;
  success: string;
  variant?: "destructive" | "outline";
}) {
  const { pending, run } = useAction();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant={variant} disabled={pending}>
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>キャンセル</AlertDialogCancel>
          <AlertDialogAction onClick={() => run(action, success)}>{label}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function SuspendButton({ userId, suspended, username }: { userId: string; suspended: boolean; username: string }) {
  const { pending, run } = useAction();
  const [reason, setReason] = useState("");
  if (suspended) {
    return (
      <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => setUserSuspension(userId, false), "利用停止を解除しました")}>
        停止を解除
      </Button>
    );
  }
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="destructive" disabled={pending}>
          利用停止
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>@{username} を利用停止にしますか？</AlertDialogTitle>
          <AlertDialogDescription>停止中は投稿・コメント・いいね・フォローなどの書き込みができなくなります。</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-2">
          <Label htmlFor={`reason-${userId}`}>理由（本人に表示されます）</Label>
          <Textarea id={`reason-${userId}`} rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>キャンセル</AlertDialogCancel>
          <AlertDialogAction onClick={() => run(() => setUserSuspension(userId, true, reason), "利用停止にしました")}>利用停止にする</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ReportActions({ reportId, targetType, targetId }: { reportId: string; targetType: string; targetId: string }) {
  const { pending, run } = useAction();
  return (
    <div className="flex flex-wrap gap-2">
      {targetType === "review" && (
        <ConfirmActionButton
          label="レビューを削除"
          title="このレビューを削除しますか？"
          description="削除すると元に戻せません。通報は対応済みになります。"
          action={async () => {
            const r = await adminDeleteReview(targetId);
            return r.ok ? resolveReport(reportId, "resolved", "レビューを削除") : r;
          }}
          success="レビューを削除しました"
        />
      )}
      {targetType === "comment" && (
        <ConfirmActionButton
          label="コメントを削除"
          title="このコメントを削除しますか？"
          description="削除すると元に戻せません。通報は対応済みになります。"
          action={async () => {
            const r = await adminDeleteComment(targetId);
            return r.ok ? resolveReport(reportId, "resolved", "コメントを削除") : r;
          }}
          success="コメントを削除しました"
        />
      )}
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => resolveReport(reportId, "resolved"), "対応済みにしました")}>
        対応済み
      </Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => resolveReport(reportId, "dismissed"), "却下しました")}>
        却下
      </Button>
    </div>
  );
}

export function DeleteTagButton({ tagId, name }: { tagId: string; name: string }) {
  return (
    <ConfirmActionButton
      label="削除"
      title={`タグ「${name}」を削除しますか？`}
      description="作品・レビューからこのタグが外れます。元に戻せません。"
      action={() => adminDeleteTag(tagId)}
      success="タグを削除しました"
    />
  );
}

const SETTINGS_FIELDS: Array<{ key: keyof RankingSettingsValues; label: string; help: string }> = [
  { key: "min_reviews", label: "総合ランキングの最低レビュー数", help: "これ未満の作品は総合・新作ランキングに含めない" },
  { key: "high_rated_min_reviews", label: "高評価ランキングの最低レビュー数", help: "平均点のみで順位付けするため多めに設定" },
  { key: "bayes_weight", label: "ベイズ平均の重み（件）", help: "全体平均を何件分加えて補正するか" },
  { key: "trending_days", label: "急上昇の集計日数", help: "直近 N 日とその前の N 日を比較" },
  { key: "new_release_days", label: "新作とみなす日数", help: "公開日からの日数" },
];

export function RankingSettingsForm({ defaults }: { defaults: Record<keyof RankingSettingsValues, number> }) {
  const { pending, run } = useAction();
  const [values, setValues] = useState(defaults);
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updateRankingSettings(values), "ランキング設定を保存しました");
      }}
    >
      {SETTINGS_FIELDS.map((f) => (
        <div key={f.key} className="space-y-1">
          <Label htmlFor={`rs-${f.key}`}>{f.label}</Label>
          <Input
            id={`rs-${f.key}`}
            type="number"
            min={f.key === "bayes_weight" ? 0 : 1}
            value={values[f.key]}
            onChange={(e) => setValues((v) => ({ ...v, [f.key]: Number(e.target.value) }))}
          />
          <p className="text-xs text-muted-foreground">{f.help}</p>
        </div>
      ))}
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "保存中…" : "設定を保存"}
        </Button>
      </div>
    </form>
  );
}

export function AnnouncementForm() {
  const { pending, run } = useAction();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => broadcastAnnouncement({ title, body, link }),
          "お知らせを送信しました",
          () => {
            setTitle("");
            setBody("");
            setLink("");
          },
        );
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="ann-title">タイトル</Label>
        <Input id="ann-title" required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="ann-body">本文</Label>
        <Textarea id="ann-body" required rows={3} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="ann-link">リンク（任意・サイト内パス）</Label>
        <Input id="ann-link" placeholder="/rankings" maxLength={200} value={link} onChange={(e) => setLink(e.target.value)} />
      </div>
      <Button type="submit" disabled={pending || !title.trim() || !body.trim()}>
        {pending ? "送信中…" : "全ユーザーに送信"}
      </Button>
    </form>
  );
}

/** 重複作品の統合（確認ダイアログ付き） */
export function MergeWorksButton({ sourceId, targetId, sourceTitle, targetTitle }: { sourceId: string; targetId: string; sourceTitle: string; targetTitle: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const merge = () =>
    startTransition(async () => {
      const res = await mergeWorks(sourceId, targetId);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`統合しました（レビュー ${res.data.reviews} 件・ライブラリ ${res.data.library} 件を移動）`);
      router.push(`/works/${targetId}`);
    });
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" disabled={pending}>
          統合する
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>作品を統合しますか？</AlertDialogTitle>
          <AlertDialogDescription>
            「{sourceTitle}」のレビュー・ライブラリ・お気に入り・タグなどを「{targetTitle}」へ移し、「{sourceTitle}」を削除します。
            同じユーザーが両方にレビューしている場合は一方のみ残り、もう一方の内容はレビューの変更履歴に保存されます。この操作は元に戻せません。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>キャンセル</AlertDialogCancel>
          <AlertDialogAction onClick={merge}>統合する</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
