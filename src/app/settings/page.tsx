import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { ProfileForm } from "@/components/users/profile-form";
import { requireUser } from "@/lib/data/auth";
import { signOut } from "@/app/actions/auth";

export const metadata: Metadata = { title: "設定" };

export default async function SettingsPage() {
  const user = await requireUser("/settings");
  const p = user.profile;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="設定" />
      <Card>
        <CardHeader>
          <CardTitle>プロフィール</CardTitle>
          <CardDescription>他のユーザーに公開される情報です</CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm
            userId={user.id}
            defaultValues={{
              username: p.username,
              display_name: p.display_name,
              bio: p.bio ?? "",
              website: p.website ?? "",
              avatar_url: p.avatar_url ?? "",
              is_library_public: p.is_library_public,
            }}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>アカウント</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <dt className="text-muted-foreground">メールアドレス</dt>
            <dd>{user.email ?? "—"}</dd>
            <dt className="text-muted-foreground">権限</dt>
            <dd>{p.role === "admin" ? "管理者" : "一般ユーザー"}</dd>
          </dl>
          <form action={signOut}>
            <Button type="submit" variant="outline">
              <LogOut />
              ログアウト
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
