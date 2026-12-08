import type { Metadata } from "next";
import { Download, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { ProfileForm } from "@/components/users/profile-form";
import { UserList } from "@/components/users/user-list";
import { UnblockButton } from "@/components/users/unblock-button";
import { requireUser } from "@/lib/data/auth";
import { getProfileDetails, listBlockedAndMuted } from "@/lib/data/profiles";
import { signOut } from "@/app/actions/auth";
import { DeleteAccountButton } from "@/components/auth/delete-account";

export const metadata: Metadata = { title: "設定" };

export default async function SettingsPage() {
  const user = await requireUser("/settings");
  const p = user.profile;
  const [details, { blocked, muted }] = await Promise.all([getProfileDetails(user.id), listBlockedAndMuted(user.id)]);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="設定" />
      {user.isSuspended && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          アカウントは利用停止中です。{details.suspended_reason && `理由: ${details.suspended_reason}`}
        </p>
      )}
      <Card>
        <CardHeader>
          <CardTitle>プロフィール</CardTitle>
          <CardDescription>公開設定に応じて他のユーザーに表示される情報です</CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm
            userId={user.id}
            defaultValues={{
              username: p.username,
              display_name: p.display_name,
              bio: details.bio ?? "",
              website: details.website ?? "",
              avatar_url: p.avatar_url ?? "",
              is_public: p.is_public,
            }}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>ブロック・ミュート</CardTitle>
          <CardDescription>ミュートしたユーザーのレビューや活動は表示されず、通知も届きません。ブロックすると互いにフォロー・いいね・コメントができなくなります。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <h3 className="text-sm font-medium">ブロック中（{blocked.length}）</h3>
            {blocked.length ? (
              <UserList users={blocked} action={(u) => <UnblockButton userId={u.id} kind="block" />} />
            ) : (
              <p className="text-sm text-muted-foreground">ブロックしているユーザーはいません</p>
            )}
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium">ミュート中（{muted.length}）</h3>
            {muted.length ? (
              <UserList users={muted} action={(u) => <UnblockButton userId={u.id} kind="mute" />} />
            ) : (
              <p className="text-sm text-muted-foreground">ミュートしているユーザーはいません</p>
            )}
          </div>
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
            <dd>{user.isAdmin ? "管理者" : "一般ユーザー"}</dd>
          </dl>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <a href="/reset-password">パスワードを変更</a>
            </Button>
            <form action={signOut}>
              <Button type="submit" variant="outline">
                <LogOut />
                ログアウト
              </Button>
            </form>
          </div>
          <div className="space-y-2 border-t pt-4">
            <h3 className="text-sm font-medium">データのダウンロード</h3>
            <p className="text-sm text-muted-foreground">
              レビュー（下書き・非公開を含む）、ライブラリと個人メモ、お気に入り、コメント、フォローなど、あなたのデータを書き出します。
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm">
                <a href="/api/me/export?format=json" download>
                  <Download />
                  すべて（JSON）
                </a>
              </Button>
              <Button asChild variant="outline" size="sm">
                <a href="/api/me/export?format=csv&type=reviews" download>
                  <Download />
                  レビュー（CSV）
                </a>
              </Button>
              <Button asChild variant="outline" size="sm">
                <a href="/api/me/export?format=csv&type=library" download>
                  <Download />
                  ライブラリ（CSV）
                </a>
              </Button>
            </div>
          </div>
          <div className="space-y-2 border-t pt-4">
            <h3 className="text-sm font-medium text-destructive">アカウントの削除</h3>
            <p className="text-sm text-muted-foreground">アカウントと投稿したすべてのデータを完全に削除します。</p>
            <DeleteAccountButton username={p.username} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
