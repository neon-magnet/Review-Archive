import Link from "next/link";
import { cn } from "@/lib/utils";

export type TabLinkItem = { href: string; label: string; active: boolean; count?: number };

/** URL ベースのタブ（サーバーコンポーネントでそのまま使える） */
export function TabLinks({ items, className, label }: { items: TabLinkItem[]; className?: string; label: string }) {
  return (
    <nav aria-label={label} className={cn("flex gap-1 overflow-x-auto border-b", className)}>
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
            item.active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {item.label}
          {item.count != null && <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums text-muted-foreground">{item.count}</span>}
        </Link>
      ))}
    </nav>
  );
}

export function buildHref(basePath: string, params: Record<string, string | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const qs = sp.toString();
  return `${basePath}${qs ? `?${qs}` : ""}`;
}
