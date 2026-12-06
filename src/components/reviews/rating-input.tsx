"use client";

import { useState } from "react";
import { Star, StarHalf } from "lucide-react";
import { cn } from "@/lib/utils";
import { RATING_LABELS, formatRating, starFills } from "@/lib/rating";

/**
 * 星 5 つで 0.5 刻み（内部的には 1〜10）の評価を入力する。
 * 各星の左半分 = 0.5、右半分 = 1.0。キーボードでは ←→ で ±0.5。
 */
export function RatingInput({
  value,
  onChange,
  id,
  invalid,
}: {
  value: number;
  onChange: (value: number) => void;
  id?: string;
  invalid?: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const display = hover ?? value;
  const fills = starFills(display);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div
        id={id}
        role="slider"
        tabIndex={0}
        aria-label="評価"
        aria-valuemin={0.5}
        aria-valuemax={5}
        aria-valuenow={value / 2}
        aria-valuetext={value ? `${formatRating(value)} / 5（${RATING_LABELS[value]}）` : "未評価"}
        aria-invalid={invalid || undefined}
        className="flex rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        onMouseLeave={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowUp") {
            e.preventDefault();
            onChange(Math.min(10, (value || 0) + 1));
          } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
            e.preventDefault();
            onChange(Math.max(1, (value || 2) - 1));
          }
        }}
      >
        {fills.map((fill, i) => (
          <span key={i} className="relative size-9">
            <Star className="absolute inset-1 size-7 text-muted-foreground/40" />
            {fill === 1 && <Star className="absolute inset-1 size-7 fill-star text-star" />}
            {fill === 0.5 && <StarHalf className="absolute inset-1 size-7 fill-star text-star" />}
            <button
              type="button"
              tabIndex={-1}
              aria-label={`${i + 0.5} 点`}
              className="absolute inset-y-0 left-0 w-1/2 cursor-pointer"
              onMouseEnter={() => setHover(i * 2 + 1)}
              onClick={() => onChange(i * 2 + 1)}
            />
            <button
              type="button"
              tabIndex={-1}
              aria-label={`${i + 1} 点`}
              className="absolute inset-y-0 right-0 w-1/2 cursor-pointer"
              onMouseEnter={() => setHover(i * 2 + 2)}
              onClick={() => onChange(i * 2 + 2)}
            />
          </span>
        ))}
      </div>
      <span className={cn("text-sm tabular-nums", display ? "text-foreground" : "text-muted-foreground")}>
        {display ? (
          <>
            <span className="text-lg font-bold">{formatRating(display)}</span>
            <span className="text-muted-foreground"> / 5 ・ {RATING_LABELS[display]}</span>
          </>
        ) : (
          "クリックして評価"
        )}
      </span>
    </div>
  );
}
