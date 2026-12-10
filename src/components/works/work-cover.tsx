"use client";

/* eslint-disable @next/next/no-img-element -- 作品カバーは任意の外部 URL / Storage を許可するため next/image を使わない */
import { useState } from "react";
import { cn, hueFromString } from "@/lib/utils";
import { categoryLabel } from "@/lib/constants";

/** カバー画像。未設定・読み込み失敗時はタイトルから生成したグラデーションを表示する */
export function WorkCover({
  title,
  category,
  coverUrl,
  className,
  size = "md",
}: {
  title: string;
  category: string;
  coverUrl: string | null;
  className?: string;
  size?: "xs" | "sm" | "md" | "lg";
}) {
  const [failed, setFailed] = useState(false);
  if (coverUrl && !failed) {
    return (
      <div className={cn("relative aspect-[2/3] overflow-hidden rounded-lg bg-muted", className)}>
        <img
          src={coverUrl}
          alt={`${title} のカバー画像`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="size-full object-cover"
        />
      </div>
    );
  }
  const hue = hueFromString(title);
  return (
    <div
      role="img"
      aria-label={failed ? `${title}（画像を読み込めませんでした）` : `${title}（画像なし）`}
      className={cn("relative flex aspect-[2/3] flex-col justify-between overflow-hidden rounded-lg p-3", className)}
      style={{
        background: `linear-gradient(150deg, oklch(0.42 0.09 ${hue}) 0%, oklch(0.24 0.05 ${(hue + 40) % 360}) 100%)`,
      }}
    >
      {size !== "xs" && (
        <span className="text-[10px] font-semibold tracking-widest text-white/60 uppercase">{categoryLabel(category)}</span>
      )}
      {size !== "xs" && (
        <span
          className={cn(
            "line-clamp-4 font-bold text-white/90 drop-shadow",
            size === "sm" ? "text-xs" : size === "lg" ? "text-xl" : "text-sm",
          )}
        >
          {title}
        </span>
      )}
    </div>
  );
}
