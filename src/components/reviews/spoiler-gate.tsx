"use client";

import { useState } from "react";
import { EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";

/** ネタバレレビューの本文を、明示的に操作するまで隠す */
export function SpoilerGate({ children, label = "このレビューにはネタバレが含まれます" }: { children: React.ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  if (open) return <>{children}</>;
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4" data-testid="spoiler-gate">
      <p className="flex items-center gap-2 text-sm text-amber-200">
        <EyeOff className="size-4" />
        {label}
      </p>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
        ネタバレを表示する
      </Button>
    </div>
  );
}
