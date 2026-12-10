"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { signInWithOAuthProvider } from "@/app/actions/auth";
import { OAUTH_PROVIDERS, type OAuthProvider } from "@/lib/oauth";

/** 有効な OAuth プロバイダのログインボタン（AUTH_OAUTH_PROVIDERS で有効化したものだけ表示） */
export function OAuthButtons({ providers, next, label = "でログイン" }: { providers: OAuthProvider[]; next?: string; label?: string }) {
  const [pending, startTransition] = useTransition();
  if (providers.length === 0) return null;
  return (
    <div className="space-y-3">
      <div className="grid gap-2">
        {providers.map((p) => (
          <Button
            key={p}
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const res = await signInWithOAuthProvider(p, next);
                if (res && !res.ok) toast.error(res.error);
              })
            }
          >
            {OAUTH_PROVIDERS[p]} {label}
          </Button>
        ))}
      </div>
      <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden>
        <span className="h-px flex-1 bg-border" />
        または
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
