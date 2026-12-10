import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ResetPasswordForm } from "@/components/auth/password-forms";
import { requireUser } from "@/lib/data/auth";

export const metadata: Metadata = { title: "新しいパスワードの設定" };

/** 再設定メールのリンク（/auth/callback 経由）でログインした状態で開く */
export default async function ResetPasswordPage() {
  await requireUser("/reset-password");
  return (
    <div className="mx-auto max-w-md py-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">新しいパスワードの設定</CardTitle>
          <CardDescription>新しいパスワードを入力してください</CardDescription>
        </CardHeader>
        <CardContent>
          <ResetPasswordForm />
        </CardContent>
      </Card>
    </div>
  );
}
