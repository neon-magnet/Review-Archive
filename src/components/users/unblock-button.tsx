"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { toggleBlock, toggleMute } from "@/app/actions/social";

export function UnblockButton({ userId, kind }: { userId: string; kind: "block" | "mute" }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = kind === "block" ? await toggleBlock(userId, false) : await toggleMute(userId, false);
          if (!res.ok) toast.error(res.error);
          else {
            toast.success(kind === "block" ? "ブロックを解除しました" : "ミュートを解除しました");
            router.refresh();
          }
        })
      }
    >
      {kind === "block" ? "ブロック解除" : "ミュート解除"}
    </Button>
  );
}
