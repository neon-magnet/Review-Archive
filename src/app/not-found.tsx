import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <EmptyState
      icon={<SearchX />}
      title="ページが見つかりません"
      description="お探しのページは削除されたか、URL が間違っている可能性があります。"
      action={
        <Button asChild>
          <Link href="/">ホームへ戻る</Link>
        </Button>
      }
      className="mt-10"
    />
  );
}
