import Link from "next/link";
import { Badge } from "@/components/ui/badge";

export function TagList({ tags, className }: { tags: Array<{ id?: string; name: string; work_count?: number }>; className?: string }) {
  return (
    <ul className={className ?? "flex flex-wrap gap-2"}>
      {tags.map((t) => (
        <li key={t.id ?? t.name}>
          <Badge variant="secondary" className="hover:bg-accent">
            <Link href={`/works?tag=${encodeURIComponent(t.name)}`}>
              #{t.name}
              {t.work_count != null && <span className="text-muted-foreground">{t.work_count}</span>}
            </Link>
          </Badge>
        </li>
      ))}
    </ul>
  );
}
