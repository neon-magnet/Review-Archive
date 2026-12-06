import { Star, StarHalf } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatRating, starFills } from "@/lib/rating";

/** 星5つ（0.5刻み）で評価を表示する。rating は 10 段階 */
export function RatingStars({
  rating,
  showValue = false,
  size = "sm",
  className,
}: {
  rating: number | null | undefined;
  showValue?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const sizeClass = { xs: "size-3", sm: "size-3.5", md: "size-4", lg: "size-6" }[size];
  const fills = starFills(rating);
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <span className="inline-flex" aria-label={`5点中 ${formatRating(rating)} 点`} role="img">
        {fills.map((fill, i) => (
          <span key={i} className={cn("relative", sizeClass)}>
            <Star className={cn("absolute inset-0 text-muted-foreground/30", sizeClass)} />
            {fill === 1 && <Star className={cn("absolute inset-0 fill-star text-star", sizeClass)} />}
            {fill === 0.5 && <StarHalf className={cn("absolute inset-0 fill-star text-star", sizeClass)} />}
          </span>
        ))}
      </span>
      {showValue && <span className="text-sm font-semibold tabular-nums">{formatRating(rating)}</span>}
    </span>
  );
}
