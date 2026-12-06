"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { toggleLike } from "@/app/actions/reviews";

export function LikeButton({
  reviewId,
  liked,
  count,
  disabled,
  isLoggedIn,
}: {
  reviewId: string;
  liked: boolean;
  count: number;
  disabled?: boolean;
  isLoggedIn: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic({ liked, count }, (_s, next: { liked: boolean; count: number }) => next);

  return (
    <Button
      variant="ghost"
      size="sm"
      aria-pressed={optimistic.liked}
      aria-label={optimistic.liked ? "いいねを取り消す" : "いいね"}
      disabled={disabled || pending}
      className={cn("gap-1.5 px-2", optimistic.liked && "text-rose-400 hover:text-rose-400")}
      onClick={() => {
        if (!isLoggedIn) {
          router.push("/login");
          return;
        }
        const next = !optimistic.liked;
        startTransition(async () => {
          setOptimistic({ liked: next, count: optimistic.count + (next ? 1 : -1) });
          const res = await toggleLike(reviewId, next);
          if (!res.ok) toast.error(res.error);
        });
      }}
    >
      <Heart className={cn("size-4", optimistic.liked && "fill-current")} />
      <span className="tabular-nums">{optimistic.count}</span>
    </Button>
  );
}
