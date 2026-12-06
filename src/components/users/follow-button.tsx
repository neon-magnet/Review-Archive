"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { UserCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { toggleFollow } from "@/app/actions/social";

export function FollowButton({
  userId,
  following,
  isLoggedIn,
  size = "default",
}: {
  userId: string;
  following: boolean;
  isLoggedIn: boolean;
  size?: "default" | "sm";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(following);

  return (
    <Button
      size={size}
      variant={optimistic ? "outline" : "default"}
      disabled={pending}
      aria-pressed={optimistic}
      onClick={() => {
        if (!isLoggedIn) {
          router.push("/login");
          return;
        }
        startTransition(async () => {
          setOptimistic(!optimistic);
          const res = await toggleFollow(userId, !optimistic);
          if (!res.ok) toast.error(res.error);
        });
      }}
    >
      {optimistic ? <UserCheck /> : <UserPlus />}
      {optimistic ? "フォロー中" : "フォローする"}
    </Button>
  );
}
