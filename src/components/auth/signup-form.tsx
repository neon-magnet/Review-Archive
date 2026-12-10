"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormError, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { signupSchema, type SignupValues } from "@/lib/validations/auth";
import { resendConfirmation, signup } from "@/app/actions/auth";
import { toast } from "sonner";

export function SignupForm() {
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { email: "", username: "", display_name: "", password: "", password_confirm: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    const res = await signup(values);
    if (!res) return;
    if (!res.ok) {
      for (const [key, message] of Object.entries(res.fieldErrors ?? {})) setError(key as keyof SignupValues, { message });
      setError("root", { message: res.error });
      return;
    }
    if (res.data.needsConfirmation) setSent(true);
  });

  if (sent) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <MailCheck className="size-10 text-primary" />
        <p className="font-medium">確認メールを送信しました</p>
        <p className="text-sm text-muted-foreground">メール内のリンクを開いて登録を完了してください。</p>
        <ResendConfirmation email={getValues("email")} />
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={errors.root?.message} />
      <FormField id="email" label="メールアドレス" required error={errors.email?.message}>
        <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="username" label="ユーザー名" required description="半角英小文字・数字・_（3〜20文字）" error={errors.username?.message}>
          <Input id="username" autoCapitalize="none" autoComplete="username" aria-invalid={!!errors.username} {...register("username")} />
        </FormField>
        <FormField id="display_name" label="表示名" required error={errors.display_name?.message}>
          <Input id="display_name" autoComplete="nickname" aria-invalid={!!errors.display_name} {...register("display_name")} />
        </FormField>
      </div>
      <FormField id="password" label="パスワード" required description="8文字以上" error={errors.password?.message}>
        <Input id="password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register("password")} />
      </FormField>
      <FormField id="password_confirm" label="パスワード（確認）" required error={errors.password_confirm?.message}>
        <Input
          id="password_confirm"
          type="password"
          autoComplete="new-password"
          aria-invalid={!!errors.password_confirm}
          {...register("password_confirm")}
        />
      </FormField>
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "登録中…" : "アカウントを作成"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        既にアカウントをお持ちの方は{" "}
        <Link href="/login" className="text-primary hover:underline">
          ログイン
        </Link>
      </p>
    </form>
  );
}

function ResendConfirmation({ email }: { email: string }) {
  const [pending, setPending] = useState(false);
  return (
    <Button
      variant="link"
      size="sm"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        const res = await resendConfirmation({ email });
        setPending(false);
        if (res.ok) toast.success("確認メールを再送信しました");
        else toast.error(res.error);
      }}
    >
      確認メールが届かない場合は再送信
    </Button>
  );
}
