import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

/** 現在の検索条件を維持したままページを切り替えるリンク */
export function Pagination({
  page,
  pageSize,
  total,
  basePath,
  params,
}: {
  page: number;
  pageSize: number;
  total: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;

  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    if (p > 1) sp.set("page", String(p));
    const qs = sp.toString();
    return `${basePath}${qs ? `?${qs}` : ""}`;
  };

  return (
    <nav aria-label="ページ送り" className="mt-8 flex items-center justify-center gap-3">
      <Button asChild={page > 1} variant="outline" size="sm" disabled={page <= 1}>
        {page > 1 ? (
          <Link href={href(page - 1)}>
            <ChevronLeft />
            前へ
          </Link>
        ) : (
          <span>
            <ChevronLeft />
            前へ
          </span>
        )}
      </Button>
      <span className="text-sm text-muted-foreground tabular-nums">
        {page} / {totalPages}
      </span>
      <Button asChild={page < totalPages} variant="outline" size="sm" disabled={page >= totalPages}>
        {page < totalPages ? (
          <Link href={href(page + 1)}>
            次へ
            <ChevronRight />
          </Link>
        ) : (
          <span>
            次へ
            <ChevronRight />
          </span>
        )}
      </Button>
    </nav>
  );
}
