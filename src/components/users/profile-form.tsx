"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImageUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormError, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { profileFormSchema, type ProfileFormValues } from "@/lib/validations/profile";
import { createClient } from "@/lib/supabase/client";
import { updateProfile } from "@/app/actions/profile";
import { AVATAR_MAX_BYTES, IMAGE_MIME_TYPES } from "@/lib/constants";
import { UserAvatar } from "./user-avatar";


export function ProfileForm({ userId, defaultValues }: { userId: string; defaultValues: ProfileFormValues }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileFormValues>({ resolver: zodResolver(profileFormSchema), defaultValues });

  const avatarUrl = useWatch({ control, name: "avatar_url" });
  const displayName = useWatch({ control, name: "display_name" });

  async function uploadAvatar(file: File) {
    if (!(IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) return toast.error("JPEG / PNG / WebP / GIF の画像を選択してください");
    if (file.size > AVATAR_MAX_BYTES) return toast.error("画像サイズは 2MB 以下にしてください");
    setUploading(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
      const path = `${userId}/avatar-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type });
      if (error) throw error;
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      setValue("avatar_url", data.publicUrl, { shouldDirty: true });
    } catch (e) {
      toast.error(`アップロードに失敗しました: ${(e as Error).message}`);
    } finally {
      setUploading(false);
    }
  }

  const onSubmit = handleSubmit(async (values) => {
    const res = await updateProfile(values);
    if (!res.ok) {
      for (const [key, message] of Object.entries(res.fieldErrors ?? {})) setError(key as keyof ProfileFormValues, { message });
      setError("root", { message: res.error });
      return;
    }
    toast.success("プロフィールを更新しました");
    router.refresh();
  });

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <FormError message={errors.root?.message} />
      <div className="flex items-center gap-4">
        <UserAvatar user={{ display_name: displayName || "?", avatar_url: avatarUrl || null }} className="size-20 text-2xl" />
        <div className="flex flex-col gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void uploadAvatar(file);
              e.target.value = "";
            }}
          />
          <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
            <ImageUp />
            {uploading ? "アップロード中…" : "アバターを変更"}
          </Button>
          {avatarUrl && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setValue("avatar_url", "", { shouldDirty: true })}>
              アバターを削除
            </Button>
          )}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="display_name" label="表示名" required error={errors.display_name?.message}>
          <Input id="display_name" aria-invalid={!!errors.display_name} {...register("display_name")} />
        </FormField>
        <FormField id="username" label="ユーザー名" required description="プロフィール URL に使われます" error={errors.username?.message}>
          <Input id="username" autoCapitalize="none" aria-invalid={!!errors.username} {...register("username")} />
        </FormField>
      </div>
      <FormField id="bio" label="自己紹介" error={errors.bio?.message}>
        <Textarea id="bio" rows={4} {...register("bio")} />
      </FormField>
      <FormField id="website" label="Web サイト" error={errors.website?.message}>
        <Input id="website" placeholder="https://" {...register("website")} />
      </FormField>
      <Controller
        control={control}
        name="is_public"
        render={({ field }) => (
          <div className="flex items-center justify-between gap-4 rounded-lg border p-4">
            <div className="space-y-1">
              <Label htmlFor="is_public">プロフィールを公開する</Label>
              <p className="text-xs text-muted-foreground">オフにすると、自己紹介・レビュー・ライブラリ・統計などは自分だけが閲覧できます（他のユーザーには表示名とアイコンのみ表示されます）。</p>
            </div>
            <Switch id="is_public" checked={field.value} onCheckedChange={field.onChange} />
          </div>
        )}
      />
      <Button type="submit" disabled={isSubmitting || uploading || !isDirty}>
        {isSubmitting ? "保存中…" : "保存する"}
      </Button>
    </form>
  );
}
