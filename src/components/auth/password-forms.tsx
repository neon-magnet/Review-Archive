"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormError, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordValues,
  type ResetPasswordValues,
} from "@/lib/validations/auth";
import { requestPasswordReset, updatePassword } from "@/app/actions/auth";

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: "" } });

  const onSubmit = handleSubmit(async (values) => {
    const res = await requestPasswordReset(values);
    if (!res.ok) return setError("root", { message: res.error });
    setSent(true);
  });

  if (sent) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center" role="status">
        <MailCheck className="size-10 text-primary" />
        <p className="font-medium">再設定用のメールを送信しました</p>
        <p className="text-sm text-muted-foreground">登録済みのメールアドレスの場合、パスワード再設定用のリンクが届きます。</p>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={errors.root?.message} />
      <FormField id="email" label="メールアドレス" required error={errors.email?.message}>
        <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
      </FormField>
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "送信中…" : "再設定メールを送信"}
      </Button>
      <p className="text-center text-sm">
        <Link href="/login" className="text-primary hover:underline">
          ログインに戻る
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({ resolver: zodResolver(resetPasswordSchema), defaultValues: { password: "", password_confirm: "" } });

  const onSubmit = handleSubmit(async (values) => {
    const res = await updatePassword(values);
    if (!res.ok) {
      for (const [key, message] of Object.entries(res.fieldErrors ?? {})) setError(key as keyof ResetPasswordValues, { message });
      return setError("root", { message: res.error });
    }
    toast.success("パスワードを変更しました");
    router.push("/");
    router.refresh();
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={errors.root?.message} />
      <FormField id="password" label="新しいパスワード" required description="8文字以上" error={errors.password?.message}>
        <Input id="password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register("password")} />
      </FormField>
      <FormField id="password_confirm" label="新しいパスワード（確認）" required error={errors.password_confirm?.message}>
        <Input id="password_confirm" type="password" autoComplete="new-password" aria-invalid={!!errors.password_confirm} {...register("password_confirm")} />
      </FormField>
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "更新中…" : "パスワードを変更"}
      </Button>
    </form>
  );
}
