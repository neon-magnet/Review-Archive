"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { WORK_SORTS, WORK_STATUSES, WORK_STATUS_LABELS, type MediaTypeInfo } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** URL クエリと同期する作品フィルタ */
export function WorkFilters({ mediaTypes }: { mediaTypes: MediaTypeInfo[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const update = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    params.delete("page");
    startTransition(() => router.push(`${pathname}${params.size ? `?${params}` : ""}`));
  };

  const type = searchParams.get("type") ?? "";
  const status = searchParams.get("status") ?? "";
  const sort = searchParams.get("sort") ?? "newest";
  const tag = searchParams.get("tag");
  const q = searchParams.get("q");

  return (
    <div className={cn("space-y-3", pending && "opacity-70")}>
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="ジャンル">
        {[{ code: "", name: "すべて" }, ...mediaTypes].map((m) => (
          <Button
            key={m.code || "all"}
            role="tab"
            aria-selected={type === m.code}
            size="sm"
            variant={type === m.code ? "default" : "secondary"}
            className="rounded-full"
            onClick={() => update("type", m.code || null)}
          >
            {m.name}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect aria-label="完結状態" className="w-40" value={status} onChange={(e) => update("status", e.target.value || null)}>
          <option value="">完結状態: すべて</option>
          {WORK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {WORK_STATUS_LABELS[s]}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="並び替え" className="w-36" value={sort} onChange={(e) => update("sort", e.target.value)}>
          {Object.entries(WORK_SORTS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
        {q && (
          <Button variant="outline" size="sm" className="rounded-full" onClick={() => update("q", null)}>
            「{q}」
            <X />
          </Button>
        )}
        {tag && (
          <Button variant="outline" size="sm" className="rounded-full" onClick={() => update("tag", null)}>
            #{tag}
            <X />
          </Button>
        )}
      </div>
    </div>
  );
}
