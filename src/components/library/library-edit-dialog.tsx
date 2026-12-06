"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FormError, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { GAME_CLEAR_STATUS, LIBRARY_STATUSES, libraryStatusLabel, type CategoryInfo } from "@/lib/constants";
import type { LibraryItem } from "@/lib/data/types";
import { libraryFormSchema, type LibraryFormValues } from "@/lib/validations/library";
import { removeFromLibrary, saveLibraryEntry } from "@/app/actions/library";

const str = (v: number | null | undefined) => (v == null ? "" : String(v));

export function LibraryEditDialog({
  workId,
  workTitle,
  category,
  categories,
  item,
  isFavorite,
  note,
  trigger,
}: {
  workId: string;
  workTitle: string;
  category: string;
  categories: CategoryInfo[];
  item: LibraryItem | null;
  isFavorite: boolean;
  note: string | null;
  trigger: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const unit = categories.find((c) => c.code === category)?.progress_unit ?? null;
  const clearStatus = (item?.progress_detail as { clear_status?: string } | null)?.clear_status ?? "";
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LibraryFormValues>({
    resolver: zodResolver(libraryFormSchema),
    values: {
      status: item?.status ?? "planned",
      started_at: item?.started_at ?? "",
      completed_at: item?.completed_at ?? "",
      consumption_count: str(item?.consumption_count),
      progress_percent: str(item?.progress_percent),
      progress_current: str(item?.progress_current),
      progress_total: str(item?.progress_total),
      clear_status: (["not_cleared", "cleared", "all_clear"].includes(clearStatus) ? clearStatus : "") as LibraryFormValues["clear_status"],
      personal_note: note ?? "",
      is_favorite: isFavorite,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    const res = await saveLibraryEntry(workId, values);
    if (!res.ok) {
      for (const [key, message] of Object.entries(res.fieldErrors ?? {})) setError(key as keyof LibraryFormValues, { message });
      setError("root", { message: res.error });
      return;
    }
    toast.success("ライブラリを更新しました");
    setOpen(false);
    router.refresh();
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>ライブラリを編集</DialogTitle>
          <DialogDescription>{workTitle}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <FormError message={errors.root?.message} />
          <FormField id="lib-status" label="ステータス" error={errors.status?.message}>
            <NativeSelect id="lib-status" {...register("status")}>
              {LIBRARY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {libraryStatusLabel(s, category, categories)}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField id="lib-started" label="開始日" error={errors.started_at?.message}>
              <Input id="lib-started" type="date" {...register("started_at")} />
            </FormField>
            <FormField id="lib-completed" label="完了日" error={errors.completed_at?.message}>
              <Input id="lib-completed" type="date" {...register("completed_at")} />
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <FormField id="lib-current" label={unit ? `進捗（${unit}）` : "進捗"} error={errors.progress_current?.message}>
              <Input id="lib-current" inputMode="numeric" {...register("progress_current")} />
            </FormField>
            <FormField id="lib-total" label={unit ? `全体（${unit}）` : "全体"} error={errors.progress_total?.message}>
              <Input id="lib-total" inputMode="numeric" {...register("progress_total")} />
            </FormField>
            <FormField id="lib-percent" label="進捗率（%）" error={errors.progress_percent?.message}>
              <Input id="lib-percent" inputMode="numeric" placeholder="自動計算" {...register("progress_percent")} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField id="lib-count" label="鑑賞・読了・クリア回数" error={errors.consumption_count?.message}>
              <Input id="lib-count" inputMode="numeric" {...register("consumption_count")} />
            </FormField>
            {category === "game" && (
              <FormField id="lib-clear" label="クリア状況" error={errors.clear_status?.message}>
                <NativeSelect id="lib-clear" {...register("clear_status")}>
                  <option value="">未設定</option>
                  {Object.entries(GAME_CLEAR_STATUS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
            )}
          </div>
          <FormField id="lib-note" label="メモ（自分だけに表示）" error={errors.personal_note?.message}>
            <Textarea id="lib-note" rows={3} {...register("personal_note")} />
          </FormField>
          <div className="flex items-center gap-2">
            <Controller
              control={control}
              name="is_favorite"
              render={({ field }) => (
                <Checkbox id="lib-fav" checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />
              )}
            />
            <Label htmlFor="lib-fav">お気に入り</Label>
          </div>
          <DialogFooter className="gap-2 sm:justify-between">
            {item ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive"
                disabled={isSubmitting}
                onClick={async () => {
                  if (!window.confirm("ライブラリから削除しますか？（履歴も削除されます）")) return;
                  const res = await removeFromLibrary(workId);
                  if (!res.ok) toast.error(res.error);
                  else {
                    toast.success("ライブラリから削除しました");
                    setOpen(false);
                    router.refresh();
                  }
                }}
              >
                ライブラリから削除
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "保存中…" : "保存"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
