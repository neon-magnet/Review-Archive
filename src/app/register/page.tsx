import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SignupForm } from "@/components/auth/signup-form";
import { getCurrentUser } from "@/lib/data/auth";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { getEnabledOAuthProviders } from "@/lib/oauth";

export const metadata: Metadata = { title: "新規登録" };

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <div className="mx-auto max-w-md py-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">新規登録</CardTitle>
          <CardDescription>作品の記録とレビューをはじめましょう</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <OAuthButtons providers={getEnabledOAuthProviders()} label="で登録" />
            <SignupForm />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
