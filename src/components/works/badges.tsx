import { FlaskConical, Globe } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { categoryLabel } from "@/lib/constants";
import { EXTERNAL_SOURCE_LABELS, type ExternalSource } from "@/lib/external/types";
import { cn } from "@/lib/utils";

export function CategoryBadge({ category, className }: { category: string; className?: string }) {
  return (
    <Badge variant="accent" className={className}>
      {categoryLabel(category)}
    </Badge>
  );
}

/** 開発用シードデータ（架空の作品）であることを明示する */
export function SampleBadge({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <Badge
      variant="outline"
      title="開発用のサンプルデータ（架空の作品）です"
      className={cn("border-amber-500/40 bg-amber-500/10 text-amber-300", className)}
    >
      <FlaskConical />
      {compact ? "サンプル" : "サンプルデータ"}
    </Badge>
  );
}

export function ExternalSourceBadge({ source, className }: { source: string; className?: string }) {
  const label = EXTERNAL_SOURCE_LABELS[source as ExternalSource] ?? source;
  return (
    <Badge variant="outline" className={cn("text-sky-300", className)} title={`${label} から取り込んだ作品情報`}>
      <Globe />
      {label}
    </Badge>
  );
}
