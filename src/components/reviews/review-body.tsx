"use client";

import { useState } from "react";
import { EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

/** ネタバレを含むレビューは本文を伏せ、クリックで表示する */
export function ReviewBody({ body, hasSpoilers, clamp }: { body: string; hasSpoilers: boolean; clamp?: boolean }) {
  const [revealed, setRevealed] = useState(!hasSpoilers);
  if (!body) return null;

  if (!revealed) {
    return (
      <button
        type="button"
        onClick={() => setRevealed(true)}
        className="flex w-full items-center gap-2 rounded-md border border-dashed border-amber-500/40 bg-amber-500/5 px-3 py-3 text-left text-sm text-amber-200/80 hover:bg-amber-500/10"
      >
        <EyeOff className="size-4 shrink-0" />
        ネタバレを含むレビューです。クリックして表示
      </button>
    );
  }
  return <p className={cn("text-sm leading-relaxed whitespace-pre-wrap text-foreground/90", clamp && "line-clamp-5")}>{body}</p>;
}
