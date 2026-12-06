import Link from "next/link";
import { Badge } from "@/components/ui/badge";

export function TagList({
  tags,
  className,
  basePath = "/explore",
}: {
  tags: Array<{ id?: string; name: string; slug?: string; count?: number }>;
  className?: string;
  basePath?: string;
}) {
  return (
    <ul className={className ?? "flex flex-wrap gap-2"}>
      {tags.map((t) => (
        <li key={t.id ?? t.name}>
          <Badge variant="secondary" className="hover:bg-accent">
            <Link href={`${basePath}?tag=${encodeURIComponent(t.slug ?? t.name)}`}>
              #{t.name}
              {t.count != null && <span className="ml-1 text-muted-foreground">{t.count}</span>}
            </Link>
          </Badge>
        </li>
      ))}
    </ul>
  );
}
