"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <EmptyState
      icon={<TriangleAlert />}
      title="エラーが発生しました"
      description="時間をおいて再度お試しください。問題が続く場合はページを再読み込みしてください。"
      action={<Button onClick={reset}>再試行</Button>}
      className="mt-10"
    />
  );
}
