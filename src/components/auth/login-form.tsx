"use client";

import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { FormError, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { loginSchema, type LoginValues } from "@/lib/validations/auth";
import { login } from "@/app/actions/auth";

export function LoginForm({ next, initialError }: { next?: string; initialError?: string }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  const onSubmit = handleSubmit(async (values) => {
    const res = await login(values, next);
    // 成功時はサーバー側で redirect される
    if (res && !res.ok) setError("root", { message: res.error });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={errors.root?.message ?? initialError} />
      <FormField id="email" label="メールアドレス" error={errors.email?.message}>
        <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
      </FormField>
      <FormField id="password" label="パスワード" error={errors.password?.message}>
        <Input id="password" type="password" autoComplete="current-password" aria-invalid={!!errors.password} {...register("password")} />
      </FormField>
      <div className="text-right text-xs">
        <Link href="/forgot-password" className="text-muted-foreground hover:text-foreground hover:underline">
          パスワードをお忘れの方
        </Link>
      </div>
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "ログイン中…" : "ログイン"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        アカウントをお持ちでない方は{" "}
        <Link href="/register" className="text-primary hover:underline">
          新規登録
        </Link>
      </p>
    </form>
  );
}
