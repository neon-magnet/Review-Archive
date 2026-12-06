"use client";

import { cn } from "@/lib/utils";
import { SCORE_LABELS, SCORE_MAX, SCORE_MIN } from "@/lib/rating";

/**
 * 0〜10 の点数入力（ラジオグループ）。nullable の場合は「未評価」を選べる（0 点とは区別）。
 */
export function ScoreInput({
  id,
  value,
  onChange,
  nullable,
  label,
  invalid,
  size = "md",
}: {
  id: string;
  value: number | null;
  onChange: (value: number | null) => void;
  nullable?: boolean;
  label: string;
  invalid?: boolean;
  size?: "sm" | "md";
}) {
  const scores = Array.from({ length: SCORE_MAX - SCORE_MIN + 1 }, (_, i) => SCORE_MIN + i);
  const btn = size === "sm" ? "h-7 min-w-7 text-xs" : "h-9 min-w-9 text-sm";
  return (
    <div className="space-y-1">
      <div
        id={id}
        role="radiogroup"
        aria-label={label}
        aria-invalid={invalid || undefined}
        className="flex flex-wrap gap-1"
        onKeyDown={(e) => {
          if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
          e.preventDefault();
          const cur = value ?? (e.key === "ArrowRight" ? SCORE_MIN - 1 : SCORE_MAX + 1);
          const next = Math.max(SCORE_MIN, Math.min(SCORE_MAX, cur + (e.key === "ArrowRight" ? 1 : -1)));
          onChange(next);
          (e.currentTarget.querySelector(`[data-score="${next}"]`) as HTMLElement | null)?.focus();
        }}
      >
        {nullable && (
          <button
            type="button"
            role="radio"
            aria-checked={value == null}
            tabIndex={value == null ? 0 : -1}
            onClick={() => onChange(null)}
            className={cn(
              "rounded-md border px-2 font-medium transition-colors",
              btn,
              value == null ? "border-primary bg-primary/15 text-primary" : "text-muted-foreground hover:bg-accent",
            )}
          >
            未評価
          </button>
        )}
        {scores.map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            data-score={s}
            aria-checked={value === s}
            aria-label={`${s}点 ${SCORE_LABELS[s] ?? ""}`}
            tabIndex={value === s || (value == null && !nullable && s === SCORE_MIN) ? 0 : -1}
            onClick={() => onChange(s)}
            className={cn(
              "rounded-md border font-bold tabular-nums transition-colors",
              btn,
              value === s
                ? "border-transparent bg-gradient-to-br from-violet-500 to-sky-500 text-white shadow"
                : value != null && s < value
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "hover:bg-accent",
              invalid && value == null && "border-destructive/60",
            )}
          >
            {s}
          </button>
        ))}
      </div>
      {value != null && size === "md" && (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {value} / {SCORE_MAX}・{SCORE_LABELS[value]}
        </p>
      )}
    </div>
  );
}
