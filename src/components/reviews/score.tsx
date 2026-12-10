import { cn } from "@/lib/utils";
import { formatScore, scoreTone, SCORE_MAX } from "@/lib/rating";

/** 10 点満点のスコア表示（"8.2 / 10"）。未評価は "—" */
export function ScoreDisplay({
  score,
  digits = 1,
  size = "md",
  showMax = true,
  label,
  className,
}: {
  score: number | string | null | undefined;
  digits?: number;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  showMax?: boolean;
  label?: string;
  className?: string;
}) {
  const sizes = { xs: "text-xs", sm: "text-sm", md: "text-base", lg: "text-2xl", xl: "text-4xl" } as const;
  const text = formatScore(score, digits);
  return (
    <span
      className={cn("inline-flex items-baseline gap-0.5 font-bold tabular-nums", className)}
      aria-label={score == null ? `${label ?? "評価"}なし` : `${label ?? "評価"} ${text} / ${SCORE_MAX}`}
    >
      <span className={cn(sizes[size], scoreTone(score))}>{text}</span>
      {showMax && score != null && <span className="text-[0.7em] font-medium text-muted-foreground">/{SCORE_MAX}</span>}
    </span>
  );
}

/** 0〜10 の横棒（項目別評価など） */
export function ScoreBar({ score, className }: { score: number | null; className?: string }) {
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", className)} aria-hidden>
      {score != null && (
        <div
          className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400"
          style={{ width: `${(Math.max(0, Math.min(10, score)) / 10) * 100}%` }}
        />
      )}
    </div>
  );
}
