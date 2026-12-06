import { Badge } from "@/components/ui/badge";
import { mediaTypeLabel } from "@/lib/constants";

export function MediaBadge({ mediaType, className }: { mediaType: string; className?: string }) {
  return (
    <Badge variant="accent" className={className}>
      {mediaTypeLabel(mediaType)}
    </Badge>
  );
}
