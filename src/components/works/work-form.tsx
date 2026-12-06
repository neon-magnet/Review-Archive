"use client";

import { useRef, useState } from "react";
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
  DEFAULT_CREATOR_ROLE,
  WORK_STATUSES,
  WORK_STATUS_LABELS,
  detailFieldsFor,
  type MediaTypeInfo,
} from "@/lib/constants";
import { workFormSchema, type WorkFormValues } from "@/lib/validations/work";
import { createClient } from "@/lib/supabase/client";
import { saveWork } from "@/app/actions/works";
import { WorkCover } from "./work-cover";

const MAX_COVER_BYTES = 5 * 1024 * 1024;

export function WorkForm({
  workId,
  mediaTypes,
  defaultValues,
  userId,
}: {
  workId: string | null;
  mediaTypes: MediaTypeInfo[];
  defaultValues?: WorkFormValues;
  userId: string;
}) {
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
      media_type: mediaTypes[0]?.code ?? "manga",
      title: "",
      aliases: "",
      synopsis: "",
      cover_url: "",
      release_date: "",
      status: "unknown",
      tags: "",
      creators: [{ name: "", role: DEFAULT_CREATOR_ROLE[mediaTypes[0]?.code ?? "manga"] ?? "author" }],
      details: {},
      external_ids: "",
    },
  });
  const creators = useFieldArray({ control, name: "creators" });

  const mediaType = useWatch({ control, name: "media_type" });
  const coverUrl = useWatch({ control, name: "cover_url" });
  const title = useWatch({ control, name: "title" });
  const detailFields = detailFieldsFor(mediaType);

  async function uploadCover(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error("画像ファイルを選択してください");
      return;
    }
    if (file.size > MAX_COVER_BYTES) {
      toast.error("画像サイズは 5MB 以下にしてください");
      return;
    }
    setUploading(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const path = `${userId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("covers").upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      const { data } = supabase.storage.from("covers").getPublicUrl(path);
      setValue("cover_url", data.publicUrl, { shouldDirty: true, shouldValidate: true });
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
        <WorkCover title={title || "タイトル未設定"} mediaType={mediaType} coverUrl={coverUrl || null} size="lg" className="w-40 lg:w-full" />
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
            <Button type="button" variant="ghost" size="sm" onClick={() => setValue("cover_url", "", { shouldDirty: true })}>
              削除
            </Button>
          )}
        </div>
        <FormField id="cover_url" label="または画像 URL" error={errors.cover_url?.message}>
          <Input id="cover_url" placeholder="https://…" aria-invalid={!!errors.cover_url} {...register("cover_url")} />
        </FormField>
      </div>

      <div className="space-y-8">
        <FormError message={errors.root?.message} />

        <section className="space-y-4">
          <h2 className="font-semibold">基本情報</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="media_type" label="ジャンル" required error={errors.media_type?.message}>
              <NativeSelect id="media_type" {...register("media_type")}>
                {mediaTypes.map((m) => (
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
          <FormField id="synopsis" label="あらすじ" error={errors.synopsis?.message}>
            <Textarea id="synopsis" rows={6} {...register("synopsis")} />
          </FormField>
        </section>

        <section className="space-y-4">
          <h2 className="font-semibold">制作者</h2>
          <p className="text-sm text-muted-foreground">作者・監督・制作会社などを役割と一緒に登録します。</p>
          <div className="space-y-2">
            {creators.fields.map((field, index) => (
              <div key={field.id} className="flex gap-2">
                <NativeSelect className="w-32 shrink-0" aria-label="役割" {...register(`creators.${index}.role`)}>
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
            onClick={() => creators.append({ name: "", role: DEFAULT_CREATOR_ROLE[mediaType] ?? "author" })}
          >
            <Plus />
            制作者を追加
          </Button>
        </section>

        {detailFields.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-semibold">ジャンル固有の情報</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {detailFields.map((f) => (
                <FormField
                  key={`${mediaType}-${f.key}`}
                  id={`details-${f.key}`}
                  label={`${f.label}${f.unit ? `（${f.unit}）` : ""}`}
                  error={detailErrors?.[f.key]?.message}
                >
                  <Input
                    id={`details-${f.key}`}
                    type={f.type === "date" ? "date" : "text"}
                    inputMode={f.type === "number" ? "numeric" : undefined}
                    placeholder={f.placeholder}
                    aria-invalid={!!detailErrors?.[f.key]}
                    {...register(`details.${f.key}`)}
                  />
                </FormField>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-4">
          <h2 className="font-semibold">外部 ID</h2>
          <FormField
            id="external_ids"
            label="外部サービスの識別子"
            description="1行に1つ「サービス名: ID」の形式（例: tmdb: 12345）"
            error={errors.external_ids?.message}
          >
            <Textarea id="external_ids" rows={2} className="min-h-0 font-mono text-xs" {...register("external_ids")} />
          </FormField>
        </section>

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
