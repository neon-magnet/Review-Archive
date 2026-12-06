import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "@/components/auth/login-form";
import { firstParam } from "@/lib/utils";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/data/auth";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { getEnabledOAuthProviders } from "@/lib/oauth";

export const metadata: Metadata = { title: "ログイン" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = firstParam(sp.next);
  if (await getCurrentUser()) redirect(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
  const error = firstParam(sp.error) === "auth_callback" ? "認証に失敗しました。もう一度お試しください" : undefined;
  return (
    <div className="mx-auto max-w-md py-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">ログイン</CardTitle>
          <CardDescription>Review Archive へようこそ</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <OAuthButtons providers={getEnabledOAuthProviders()} next={next} />
            <LoginForm next={next} initialError={error} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
