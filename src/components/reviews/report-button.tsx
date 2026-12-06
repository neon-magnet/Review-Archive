"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { REPORT_REASONS, type ReportTarget } from "@/lib/constants";
import { submitReport } from "@/app/actions/reviews";
import type { ReportFormValues } from "@/lib/validations/review";

const TARGET_LABELS: Record<ReportTarget, string> = { review: "レビュー", comment: "コメント", user: "ユーザー", work: "作品情報" };

type DialogProps = { targetType: ReportTarget; targetId: string; open: boolean; onOpenChange: (open: boolean) => void; trigger?: React.ReactNode };

/** 通報ダイアログ（開閉は呼び出し側で制御できる） */
export function ReportDialog({ targetType, targetId, open, onOpenChange, trigger }: DialogProps) {
  const [reason, setReason] = useState<ReportFormValues["reason"]>("spam");
  const [details, setDetails] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{TARGET_LABELS[targetType]}を通報</DialogTitle>
          <DialogDescription>運営が内容を確認し、規約に違反している場合は削除などの対応を行います。</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="report-reason">理由</Label>
            <NativeSelect id="report-reason" value={reason} onChange={(e) => setReason(e.target.value as ReportFormValues["reason"])}>
              {Object.entries(REPORT_REASONS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-2">
            <Label htmlFor="report-details">詳細（任意）</Label>
            <Textarea id="report-details" rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button
            disabled={pending}
            onClick={async () => {
              setPending(true);
              const res = await submitReport({ target_type: targetType, target_id: targetId, reason, details });
              setPending(false);
              if (!res.ok) {
                toast.error(res.error);
                return;
              }
              toast.success("通報を受け付けました");
              onOpenChange(false);
              setDetails("");
            }}
          >
            {pending ? "送信中…" : "通報する"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ReportButton({ targetType, targetId, iconOnly }: { targetType: ReportTarget; targetId: string; iconOnly?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <ReportDialog
      targetType={targetType}
      targetId={targetId}
      open={open}
      onOpenChange={setOpen}
      trigger={
        iconOnly ? (
          <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`${TARGET_LABELS[targetType]}を通報`}>
            <Flag />
          </Button>
        ) : (
          <Button variant="ghost" size="sm" className="text-muted-foreground">
            <Flag />
            通報
          </Button>
        )
      }
    />
  );
}
