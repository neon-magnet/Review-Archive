"use client";

/* eslint-disable @next/next/no-img-element -- アップロード前のプレビューと署名付き URL の表示のため */
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus, Loader2, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormError, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { emptyAspectScores, reviewFormSchema, type ReviewFormValues } from "@/lib/validations/review";
import { attachReviewImages, removeReviewImage, saveReview } from "@/app/actions/reviews";
import { createClient } from "@/lib/supabase/client";
import { IMAGE_MAX_BYTES, IMAGE_MIME_TYPES, REVIEW_IMAGE_LIMIT, REVIEW_STATUS_LABELS } from "@/lib/constants";
import { REVIEW_ASPECTS } from "@/lib/rating";
import { splitList } from "@/lib/utils";
import { MarkdownBody } from "./markdown-body";
import { MarkdownEditor } from "./markdown-editor";
import { ScoreInput } from "./score-input";
import { ScoreDisplay } from "./score";

type ExistingImage = { id: string; url: string | null; storage_path: string };
type AutosaveData = { values: ReviewFormValues; savedAt: number };

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

export function ReviewForm({
  workId,
  workTitle,
  userId,
  reviewId,
  defaultValues,
  existingImages = [],
  serverUpdatedAt,
  allowDraft = true,
  progressUnit = null,
}: {
  workId: string;
  workTitle: string;
  userId: string;
  reviewId?: string;
  defaultValues?: Partial<ReviewFormValues>;
  existingImages?: ExistingImage[];
  serverUpdatedAt?: string;
  /** 公開済み・非公開のレビューを編集するときは下書きに戻せないようにする */
  allowDraft?: boolean;
  /** 作品カテゴリの進捗単位（話・巻など）。null（映画など）の場合は時点の入力欄を出さない */
  progressUnit?: string | null;
}) {
  const router = useRouter();
  const storageKey = `review-autosave:${userId}:${workId}`;
  const form = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewFormSchema),
    defaultValues: {
      overall_score: null,
      scores: emptyAspectScores(),
      title: "",
      body: "",
      is_spoiler: false,
      progress_point: null,
      tags: "",
      status: "published",
      ...defaultValues,
    },
  });
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    getValues,
    trigger,
    formState: { errors, isSubmitting },
  } = form;
  const values = useWatch({ control });
  const [step, setStep] = useState<"edit" | "confirm">("edit");
  const [formError, setFormError] = useState<string | null>(null);
  const [images, setImages] = useState<ExistingImage[]>(existingImages);
  const [files, setFiles] = useState<File[]>([]);
  const [restorable, setRestorable] = useState<AutosaveData | null>(null);
  const [lastAutosave, setLastAutosave] = useState<number | null>(null);
  const submittedRef = useRef(false);
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  // 自動保存（ブラウザ内）。サーバーの内容より新しい自動保存があれば復元を提案する
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return;
      const data = JSON.parse(raw) as AutosaveData;
      const serverTime = serverUpdatedAt ? new Date(serverUpdatedAt).getTime() : 0;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- マウント時に一度だけ localStorage を読む
      if (data.savedAt > serverTime) setRestorable(data);
      else window.localStorage.removeItem(storageKey);
    } catch {
      window.localStorage.removeItem(storageKey);
    }
  }, [storageKey, serverUpdatedAt]);

  useEffect(() => {
    if (submittedRef.current || restorable) return;
    const handle = window.setTimeout(() => {
      try {
        const data: AutosaveData = { values: getValues(), savedAt: Date.now() };
        window.localStorage.setItem(storageKey, JSON.stringify(data));
        setLastAutosave(data.savedAt);
      } catch {
        // 容量超過などは無視（自動保存は補助機能）
      }
    }, 1500);
    return () => window.clearTimeout(handle);
  }, [values, storageKey, getValues, restorable]);

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const next = [...files];
    for (const file of Array.from(list)) {
      if (!(IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
        toast.error(`${file.name}: JPEG / PNG / WebP / GIF のみアップロードできます`);
        continue;
      }
      if (file.size > IMAGE_MAX_BYTES) {
        toast.error(`${file.name}: 5MB 以下の画像を選択してください`);
        continue;
      }
      if (images.length + next.length >= REVIEW_IMAGE_LIMIT) {
        toast.error(`画像は ${REVIEW_IMAGE_LIMIT} 枚までです`);
        break;
      }
      next.push(file);
    }
    setFiles(next);
  };

  const submit = async (data: ReviewFormValues) => {
    setFormError(null);
    const res = await saveReview(workId, data);
    if (!res.ok) {
      setFormError(res.error);
      if (res.fieldErrors) {
        for (const [k, v] of Object.entries(res.fieldErrors)) setError(k as keyof ReviewFormValues, { message: v });
      }
      setStep("edit");
      return;
    }
    const id = res.data.id;

    if (files.length > 0) {
      const supabase = createClient();
      const paths: string[] = [];
      for (const file of files) {
        const path = `${userId}/${crypto.randomUUID()}.${EXT[file.type]}`;
        const { error } = await supabase.storage.from("review-images").upload(path, file, { contentType: file.type, upsert: false });
        if (error) {
          toast.error(`画像のアップロードに失敗しました: ${file.name}`);
          continue;
        }
        paths.push(path);
      }
      const attached = await attachReviewImages(id, paths);
      if (!attached.ok) toast.error(attached.error);
    }

    submittedRef.current = true;
    window.localStorage.removeItem(storageKey);
    toast.success(data.status === "draft" ? "下書きを保存しました" : reviewId ? "レビューを更新しました" : "レビューを投稿しました");
    if (data.status === "draft") {
      setFiles([]);
      router.replace(`/reviews/${id}/edit`);
      router.refresh();
    } else {
      router.push(`/reviews/${id}`);
      router.refresh();
    }
  };

  const saveDraft = () => {
    form.setValue("status", "draft");
    void handleSubmit(submit)();
  };

  const toConfirm = async () => {
    if (getValues("status") === "draft") form.setValue("status", "published");
    const ok = await trigger();
    if (ok) {
      setStep("confirm");
      window.scrollTo({ top: 0 });
    }
  };

  const ratedAspects = REVIEW_ASPECTS.filter((a) => values.scores?.[a.code] != null);

  if (step === "confirm") {
    return (
      <div className="space-y-6" data-testid="review-confirm">
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm">
          以下の内容で{getValues("status") === "private" ? "保存（非公開）" : "公開"}します。内容を確認してください。
        </div>
        <FormError message={formError} />
        <dl className="space-y-4 rounded-xl border bg-card p-5">
          <div>
            <dt className="text-xs text-muted-foreground">作品</dt>
            <dd className="font-semibold">{workTitle}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">総合評価</dt>
            <dd>
              <ScoreDisplay score={values.overall_score ?? null} digits={0} size="xl" />
            </dd>
          </div>
          {ratedAspects.length > 0 && (
            <div>
              <dt className="text-xs text-muted-foreground">項目別評価</dt>
              <dd className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {ratedAspects.map((a) => (
                  <span key={a.code}>
                    {a.name}: <strong>{values.scores?.[a.code]}</strong>
                  </span>
                ))}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-xs text-muted-foreground">タイトル</dt>
            <dd className="font-semibold">{values.title || "（タイトルなし）"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">本文</dt>
            <dd className="mt-1 rounded-md border p-3">
              {values.body?.trim() ? <MarkdownBody source={values.body} /> : <span className="text-sm text-muted-foreground">（本文なし）</span>}
            </dd>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <span>ネタバレ: {values.is_spoiler ? "あり" : "なし"}</span>
            {progressUnit && <span>時点: {values.progress_point ? `${values.progress_point}${progressUnit}時点` : "最後まで"}</span>}
            <span>公開設定: {REVIEW_STATUS_LABELS[values.status ?? "published"]}</span>
            <span>タグ: {splitList(values.tags).map((t) => `#${t}`).join(" ") || "なし"}</span>
            <span>画像: {images.length + files.length} 枚</span>
          </div>
        </dl>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setStep("edit")} disabled={isSubmitting}>
            修正する
          </Button>
          <Button type="button" onClick={() => void handleSubmit(submit)()} disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" />}
            {isSubmitting ? "保存中…" : getValues("status") === "private" ? "非公開で保存する" : reviewId ? "更新して公開する" : "投稿する"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void toConfirm();
      }}
      className="space-y-6"
      noValidate
    >
      {restorable && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-sky-500/30 bg-sky-500/5 p-3 text-sm" role="status">
          <RotateCcw className="size-4 text-sky-300" />
          <span>前回の入力途中の内容が自動保存されています（{new Date(restorable.savedAt).toLocaleString("ja-JP")}）。</span>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                reset(restorable.values);
                setRestorable(null);
              }}
            >
              復元する
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                window.localStorage.removeItem(storageKey);
                setRestorable(null);
              }}
            >
              破棄
            </Button>
          </div>
        </div>
      )}
      <FormError message={formError} />

      <FormField id="overall_score" label="総合評価（0〜10）" required error={errors.overall_score?.message}>
        <Controller
          control={control}
          name="overall_score"
          render={({ field }) => (
            <ScoreInput id="overall_score" label="総合評価" value={field.value} onChange={field.onChange} invalid={!!errors.overall_score} />
          )}
        />
      </FormField>

      <fieldset className="space-y-3 rounded-lg border p-4">
        <legend className="px-1 text-sm font-medium">項目別評価（任意）</legend>
        <p className="text-xs text-muted-foreground">評価しない項目は「未評価」のままにしてください（0 点とは区別されます）。</p>
        {REVIEW_ASPECTS.map((a) => (
          <div key={a.code} className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:items-center">
            <Label htmlFor={`score-${a.code}`} className="text-sm">
              {a.name}
            </Label>
            <Controller
              control={control}
              name={`scores.${a.code}`}
              render={({ field }) => (
                <ScoreInput id={`score-${a.code}`} label={a.name} value={field.value ?? null} onChange={field.onChange} nullable size="sm" />
              )}
            />
          </div>
        ))}
      </fieldset>

      <FormField id="title" label="タイトル" error={errors.title?.message}>
        <Input id="title" placeholder="一言でいうと？" maxLength={100} {...register("title")} />
      </FormField>

      <FormField
        id="body"
        label="本文（Markdown）"
        error={errors.body?.message}
        description="見出し・箇条書き・太字・引用が使えます。||ネタバレ|| で囲んだ部分は伏せ字になります。"
      >
        <Controller
          control={control}
          name="body"
          render={({ field }) => <MarkdownEditor id="body" value={field.value} onChange={field.onChange} invalid={!!errors.body} />}
        />
      </FormField>

      <div className="flex items-start gap-3 rounded-lg border p-3">
        <Controller
          control={control}
          name="is_spoiler"
          render={({ field }) => (
            <Checkbox id="is_spoiler" checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} className="mt-0.5" />
          )}
        />
        <div className="space-y-1">
          <Label htmlFor="is_spoiler">ネタバレを含む</Label>
          <p className="text-xs text-muted-foreground">一覧では本文が隠され、詳細ページでも操作するまで本文が表示されません。</p>
        </div>
      </div>

      {progressUnit && (
        <FormField
          id="progress_point"
          label={`何${progressUnit}時点の感想か（任意）`}
          error={errors.progress_point?.message}
          description={`途中までの感想なら、その時点（例: 7${progressUnit}）を入力してください。まだそこまで進んでいない人には本文が伏せて表示されます。最後までの感想なら空欄にします。`}
        >
          <div className="flex max-w-48 items-center gap-2">
            <Input
              id="progress_point"
              type="number"
              inputMode="numeric"
              min={1}
              max={1000000}
              aria-invalid={!!errors.progress_point}
              {...register("progress_point", { setValueAs: (v) => (v === "" || v == null ? null : Number(v)) })}
            />
            <span className="text-sm text-muted-foreground">{progressUnit}</span>
          </div>
        </FormField>
      )}

      <FormField id="tags" label="タグ" error={errors.tags?.message} description="カンマ区切りで 10 個まで（例: 泣ける, 考察）">
        <Input id="tags" placeholder="泣ける, 考察" {...register("tags")} />
      </FormField>

      <div className="space-y-2">
        <Label htmlFor="images">画像（任意・{REVIEW_IMAGE_LIMIT} 枚まで・1 枚 5MB 以下）</Label>
        <div className="flex flex-wrap gap-3">
          {images.map((img) => (
            <div key={img.id} className="relative size-24 overflow-hidden rounded-md border bg-muted">
              {img.url ? <img src={img.url} alt="" className="size-full object-cover" /> : <span className="p-2 text-xs">読み込み失敗</span>}
              <button
                type="button"
                aria-label="この画像を削除"
                className="absolute top-1 right-1 rounded-full bg-background/80 p-1"
                onClick={async () => {
                  if (!window.confirm("この画像を削除しますか？")) return;
                  const res = await removeReviewImage(img.id);
                  if (!res.ok) toast.error(res.error);
                  else setImages((list) => list.filter((i) => i.id !== img.id));
                }}
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
          {files.map((f, i) => (
            <div key={`${f.name}-${i}`} className="relative size-24 overflow-hidden rounded-md border border-dashed border-primary/50 bg-muted">
              <img src={previews[i]} alt="" className="size-full object-cover" />
              <button
                type="button"
                aria-label="この画像を取り消す"
                className="absolute top-1 right-1 rounded-full bg-background/80 p-1"
                onClick={() => setFiles((list) => list.filter((_, j) => j !== i))}
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
          {images.length + files.length < REVIEW_IMAGE_LIMIT && (
            <label
              htmlFor="images"
              className="flex size-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed text-xs text-muted-foreground hover:bg-accent"
            >
              <ImagePlus className="size-5" />
              追加
            </label>
          )}
          <input
            id="images"
            type="file"
            accept={IMAGE_MIME_TYPES.join(",")}
            multiple
            className="sr-only"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
        {files.length > 0 && <p className="text-xs text-muted-foreground">新しい画像は保存時にアップロードされます。</p>}
      </div>

      <FormField id="status" label="公開設定" error={errors.status?.message}>
        <NativeSelect id="status" className="w-full sm:w-64" {...register("status")}>
          <option value="published">{REVIEW_STATUS_LABELS.published}</option>
          <option value="private">{REVIEW_STATUS_LABELS.private}</option>
        </NativeSelect>
      </FormField>

      <div className="flex flex-wrap items-center gap-2 border-t pt-4">
        <Button type="submit" disabled={isSubmitting}>
          確認画面へ
        </Button>
        {allowDraft && (
          <Button type="button" variant="outline" onClick={saveDraft} disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" />}
            下書き保存
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={() => router.back()} disabled={isSubmitting}>
          キャンセル
        </Button>
        <span className="ml-auto text-xs text-muted-foreground" aria-live="polite">
          {lastAutosave && `ブラウザに自動保存しました（${new Date(lastAutosave).toLocaleTimeString("ja-JP")}）`}
        </span>
      </div>
    </form>
  );
}
