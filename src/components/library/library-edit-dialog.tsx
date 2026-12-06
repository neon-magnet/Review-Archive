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
import { LIBRARY_STATUSES, LIBRARY_STATUS_LABELS } from "@/lib/constants";
import type { LibraryEntry } from "@/lib/data/types";
import { libraryFormSchema, type LibraryFormValues } from "@/lib/validations/library";
import { removeFromLibrary, saveLibraryEntry } from "@/app/actions/library";

export function LibraryEditDialog({
  workId,
  workTitle,
  entry,
  progressUnit,
  trigger,
}: {
  workId: string;
  workTitle: string;
  entry: LibraryEntry | null;
  progressUnit: string | null;
  trigger: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LibraryFormValues>({
    resolver: zodResolver(libraryFormSchema),
    values: {
      status: entry?.status ?? "planned",
      progress: entry?.progress != null ? String(entry.progress) : "",
      is_favorite: entry?.is_favorite ?? false,
      started_on: entry?.started_on ?? "",
      finished_on: entry?.finished_on ?? "",
      note: entry?.note ?? "",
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
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>ライブラリを編集</DialogTitle>
          <DialogDescription className="line-clamp-1">{workTitle}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <FormError message={errors.root?.message} />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="lib-status" label="ステータス" error={errors.status?.message}>
              <NativeSelect id="lib-status" {...register("status")}>
                {LIBRARY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {LIBRARY_STATUS_LABELS[s]}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField id="lib-progress" label={`進捗${progressUnit ? `（${progressUnit}）` : ""}`} error={errors.progress?.message}>
              <Input id="lib-progress" inputMode="numeric" placeholder="0" {...register("progress")} />
            </FormField>
            <FormField id="lib-started" label="開始日" error={errors.started_on?.message}>
              <Input id="lib-started" type="date" {...register("started_on")} />
            </FormField>
            <FormField id="lib-finished" label="完了日" error={errors.finished_on?.message}>
              <Input id="lib-finished" type="date" {...register("finished_on")} />
            </FormField>
          </div>
          <FormField id="lib-note" label="メモ（非公開ではありません）" error={errors.note?.message}>
            <Textarea id="lib-note" rows={3} {...register("note")} />
          </FormField>
          <Controller
            control={control}
            name="is_favorite"
            render={({ field }) => (
              <div className="flex items-center gap-2">
                <Checkbox id="lib-fav" checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />
                <Label htmlFor="lib-fav" className="font-normal">
                  お気に入りに登録
                </Label>
              </div>
            )}
          />
          <DialogFooter className="sm:justify-between">
            {entry ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive"
                onClick={async () => {
                  if (!window.confirm("ライブラリから削除しますか？")) return;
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
