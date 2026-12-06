import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "アカウントを削除しました", robots: { index: false } };

export default function AccountDeletedPage() {
  return (
    <div className="mx-auto max-w-md py-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">アカウントを削除しました</CardTitle>
          <CardDescription>これまで Review Archive をご利用いただきありがとうございました。</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link href="/">トップページへ</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
