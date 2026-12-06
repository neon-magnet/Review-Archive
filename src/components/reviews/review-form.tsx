"use client";

import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormError, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reviewFormSchema, type ReviewFormValues } from "@/lib/validations/review";
import { saveReview } from "@/app/actions/reviews";
import { RatingInput } from "./rating-input";

export function ReviewForm({ workId, defaultValues }: { workId: string; defaultValues?: Partial<ReviewFormValues> }) {
  const router = useRouter();
  const isEdit = Boolean(defaultValues?.rating);
  const form = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewFormSchema),
    defaultValues: { rating: 0, title: "", body: "", has_spoilers: false, ...defaultValues },
  });
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = form;
  const bodyLength = useWatch({ control, name: "body" })?.length ?? 0;

  const onSubmit = handleSubmit(async (values) => {
    const res = await saveReview(workId, values);
    if (!res.ok) {
      for (const [key, message] of Object.entries(res.fieldErrors ?? {})) setError(key as keyof ReviewFormValues, { message });
      setError("root", { message: res.error });
      return;
    }
    toast.success(isEdit ? "レビューを更新しました" : "レビューを投稿しました");
    router.push(`/works/${workId}`);
    router.refresh();
  });

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <FormError message={errors.root?.message} />
      <FormField id="rating" label="評価" required error={errors.rating?.message}>
        <Controller
          control={control}
          name="rating"
          render={({ field }) => <RatingInput id="rating" value={field.value} onChange={field.onChange} invalid={!!errors.rating} />}
        />
      </FormField>
      <FormField id="title" label="見出し" error={errors.title?.message}>
        <Input id="title" placeholder="例: 後半の展開に震えた" maxLength={100} aria-invalid={!!errors.title} {...register("title")} />
      </FormField>
      <FormField
        id="body"
        label="感想"
        error={errors.body?.message}
        description={<span className="tabular-nums">{bodyLength.toLocaleString()} / 10,000</span>}
      >
        <Textarea
          id="body"
          rows={10}
          className="min-h-48"
          placeholder="作品の感想を自由に書いてください"
          aria-invalid={!!errors.body}
          {...register("body")}
        />
      </FormField>
      <Controller
        control={control}
        name="has_spoilers"
        render={({ field }) => (
          <div className="flex items-center gap-2">
            <Checkbox id="has_spoilers" checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />
            <Label htmlFor="has_spoilers" className="font-normal">
              ネタバレを含む（本文が伏せて表示されます）
            </Label>
          </div>
        )}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "保存中…" : isEdit ? "更新する" : "投稿する"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          キャンセル
        </Button>
      </div>
    </form>
  );
}
