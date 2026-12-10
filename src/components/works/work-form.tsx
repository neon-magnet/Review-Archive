"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImageUp, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormError, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  CREATOR_ROLES,
  DEFAULT_CREATOR_ROLES,
  IMAGE_MAX_BYTES,
  WORK_STATUSES,
  WORK_STATUS_LABELS,
  categoryLabel,
  detailFieldsFor,
  type CategoryInfo,
} from "@/lib/constants";
import type { Genre } from "@/lib/data/types";
import { workFormSchema, type WorkFormValues } from "@/lib/validations/work";
import { createClient } from "@/lib/supabase/client";
import { saveWork } from "@/app/actions/works";
import { WorkCover } from "./work-cover";

const COVER_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
type Similar = { id: string; title: string; category: string; release_date: string | null };

export function WorkForm({
  workId,
  categories,
  genres,
  defaultValues,
  userId,
}: {
  workId: string | null;
  categories: CategoryInfo[];
  genres: Genre[];
  defaultValues?: WorkFormValues;
  userId: string;
}) {
  const firstCategory = categories[0]?.code ?? "manga";
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<WorkFormValues>({
    resolver: zodResolver(workFormSchema),
    defaultValues: defaultValues ?? {
      category: firstCategory,
      title: "",
      original_title: "",
      aliases: "",
      description: "",
      cover_image_url: "",
      release_date: "",
      status: "unknown",
      tags: "",
      genre_ids: [],
      creators: (DEFAULT_CREATOR_ROLES[firstCategory] ?? ["author"]).map((role) => ({ name: "", role })),
      details: {},
    },
  });
  const creators = useFieldArray({ control, name: "creators" });

  const category = useWatch({ control, name: "category" });
  const coverUrl = useWatch({ control, name: "cover_image_url" });
  const title = useWatch({ control, name: "title" });
  const genreIds = useWatch({ control, name: "genre_ids" });
  const detailFields = detailFieldsFor(category);
  const [similarState, setSimilar] = useState<{ key: string; works: Similar[] }>({ key: "", works: [] });
  const similarKey = `${category}:${(title ?? "").trim()}`;
  const similarEnabled = !workId && (title ?? "").trim().length >= 2;
  const similar = similarEnabled && similarState.key === similarKey ? similarState.works : [];

  // 新規登録時: 似たタイトルの作品があれば重複登録の可能性を知らせる
  useEffect(() => {
    if (!similarEnabled) return;
    const controller = new AbortController();
    const handle = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/works/similar?title=${encodeURIComponent(title.trim())}&category=${category}`, {
          signal: controller.signal,
        });
        if (res.ok) setSimilar({ key: similarKey, works: ((await res.json()) as { works: Similar[] }).works });
      } catch {
        // 候補の取得失敗は登録を妨げない
      }
    }, 500);
    return () => {
      controller.abort();
      window.clearTimeout(handle);
    };
  }, [title, category, similarEnabled, similarKey]);

  async function uploadCover(file: File) {
    if (!COVER_EXT[file.type]) {
      toast.error("JPEG / PNG / WebP 画像を選択してください");
      return;
    }
    if (file.size > IMAGE_MAX_BYTES) {
      toast.error("画像サイズは 5MB 以下にしてください");
      return;
    }
    setUploading(true);
    try {
      const supabase = createClient();
      const path = `${userId}/${crypto.randomUUID()}.${COVER_EXT[file.type]}`;
      const { error } = await supabase.storage.from("covers").upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      const { data } = supabase.storage.from("covers").getPublicUrl(path);
      setValue("cover_image_url", data.publicUrl, { shouldDirty: true, shouldValidate: true });
      toast.success("カバー画像をアップロードしました");
    } catch (e) {
      toast.error(`アップロードに失敗しました: ${(e as Error).message}`);
    } finally {
      setUploading(false);
    }
  }

  const onSubmit = handleSubmit(async (values) => {
    const res = await saveWork(workId, values);
    if (!res.ok) {
      for (const [key, message] of Object.entries(res.fieldErrors ?? {})) setError(key as keyof WorkFormValues, { message });
      setError("root", { message: res.error });
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    toast.success(workId ? "作品情報を更新しました" : "作品を登録しました");
    router.push(`/works/${res.data.id}`);
  });

  const detailErrors = errors.details as Record<string, { message?: string } | undefined> | undefined;

  return (
    <form onSubmit={onSubmit} className="grid gap-8 lg:grid-cols-[220px_1fr]" noValidate>
      {/* カバー画像 */}
      <div className="space-y-3">
        <WorkCover title={title || "タイトル未設定"} category={category} coverUrl={coverUrl || null} size="lg" className="w-40 lg:w-full" />
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void uploadCover(file);
            e.target.value = "";
          }}
        />
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
            <ImageUp />
            {uploading ? "アップロード中…" : "画像をアップロード"}
          </Button>
          {coverUrl && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setValue("cover_image_url", "", { shouldDirty: true })}>
              削除
            </Button>
          )}
        </div>
        <FormField id="cover_image_url" label="または画像 URL" error={errors.cover_image_url?.message}>
          <Input id="cover_image_url" placeholder="https://…" aria-invalid={!!errors.cover_image_url} {...register("cover_image_url")} />
        </FormField>
      </div>

      <div className="space-y-8">
        <FormError message={errors.root?.message} />

        <section className="space-y-4">
          <h2 className="font-semibold">基本情報</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="category" label="カテゴリ" required error={errors.category?.message}>
              <NativeSelect id="category" {...register("category")}>
                {categories.map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.name}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField id="status" label="完結状態" error={errors.status?.message}>
              <NativeSelect id="status" {...register("status")}>
                {WORK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {WORK_STATUS_LABELS[s]}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          </div>
          <FormField id="title" label="タイトル（正式名称）" required error={errors.title?.message}>
            <Input id="title" aria-invalid={!!errors.title} {...register("title")} />
          </FormField>
          {similar.length > 0 && (
            <div role="status" className="rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
              <p className="font-medium text-amber-200">似たタイトルの作品が既に登録されています。重複していないか確認してください。</p>
              <ul className="mt-2 space-y-1">
                {similar.map((w) => (
                  <li key={w.id}>
                    <Link href={`/works/${w.id}`} target="_blank" className="text-primary hover:underline">
                      {w.title}
                    </Link>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {categoryLabel(w.category, categories)}
                      {w.release_date && ` ・ ${w.release_date.slice(0, 4)}`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <FormField id="original_title" label="原題" error={errors.original_title?.message}>
            <Input id="original_title" {...register("original_title")} />
          </FormField>
          <FormField id="aliases" label="別名" description="英語名・旧題・略称など。カンマまたは改行区切り" error={errors.aliases?.message}>
            <Textarea id="aliases" rows={2} className="min-h-0" {...register("aliases")} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="release_date" label="公開日・発売日" error={errors.release_date?.message}>
              <Input id="release_date" type="date" {...register("release_date")} />
            </FormField>
            <FormField id="tags" label="タグ" description="例: SF, ファンタジー（カンマ区切り・15個まで）" error={errors.tags?.message}>
              <Input id="tags" placeholder="SF, ファンタジー" {...register("tags")} />
            </FormField>
          </div>
          <FormField id="description" label="あらすじ・説明" error={errors.description?.message}>
            <Textarea id="description" rows={6} {...register("description")} />
          </FormField>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">ジャンル</legend>
            <div className="flex flex-wrap gap-2">
              {genres.map((g) => {
                const checked = genreIds?.includes(g.id) ?? false;
                return (
                  <label
                    key={g.id}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-xs transition-colors ${checked ? "border-primary bg-primary/15 text-primary" : "text-muted-foreground hover:bg-accent"}`}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={checked}
                      onChange={(e) =>
                        setValue(
                          "genre_ids",
                          e.target.checked ? [...(genreIds ?? []), g.id] : (genreIds ?? []).filter((id) => id !== g.id),
                          { shouldDirty: true, shouldValidate: true },
                        )
                      }
                    />
                    {g.name}
                  </label>
                );
              })}
            </div>
            {errors.genre_ids?.message && <p className="text-xs text-destructive">{errors.genre_ids.message}</p>}
          </fieldset>
        </section>

        <section className="space-y-4">
          <h2 className="font-semibold">制作者</h2>
          <p className="text-sm text-muted-foreground">著者・監督・制作会社・開発会社・発売元などを役割と一緒に登録します。</p>
          <div className="space-y-2">
            {creators.fields.map((field, index) => (
              <div key={field.id} className="flex gap-2">
                <NativeSelect className="w-36 shrink-0" aria-label="役割" {...register(`creators.${index}.role`)}>
                  {Object.entries(CREATOR_ROLES).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
                <Input placeholder="名前" aria-label="制作者名" {...register(`creators.${index}.name`)} />
                <Button type="button" variant="ghost" size="icon" aria-label="削除" onClick={() => creators.remove(index)}>
                  <X />
                </Button>
              </div>
            ))}
          </div>
          {errors.creators?.message && <p className="text-xs text-destructive">{errors.creators.message}</p>}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => creators.append({ name: "", role: DEFAULT_CREATOR_ROLES[category]?.[0] ?? "author" })}
          >
            <Plus />
            制作者を追加
          </Button>
        </section>

        {detailFields.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-semibold">{categoryLabel(category, categories)}の詳細情報</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {detailFields.map((f) => (
                <FormField
                  key={`${category}-${f.key}`}
                  id={`details-${f.key}`}
                  label={`${f.label}${f.unit ? `（${f.unit}）` : ""}`}
                  error={detailErrors?.[f.key]?.message}
                >
                  {f.type === "select" ? (
                    <NativeSelect id={`details-${f.key}`} {...register(`details.${f.key}`)}>
                      <option value="">未設定</option>
                      {Object.entries(f.options ?? {}).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </NativeSelect>
                  ) : (
                    <Input
                      id={`details-${f.key}`}
                      type={f.type === "date" ? "date" : "text"}
                      inputMode={f.type === "number" ? "numeric" : undefined}
                      placeholder={f.placeholder}
                      aria-invalid={!!detailErrors?.[f.key]}
                      {...register(`details.${f.key}`)}
                    />
                  )}
                </FormField>
              ))}
            </div>
          </section>
        )}

        <div className="flex gap-2">
          <Button type="submit" disabled={isSubmitting || uploading}>
            {isSubmitting ? "保存中…" : workId ? "更新する" : "登録する"}
          </Button>
          <Button type="button" variant="outline" onClick={() => router.back()}>
            キャンセル
          </Button>
        </div>
      </div>
    </form>
  );
}
