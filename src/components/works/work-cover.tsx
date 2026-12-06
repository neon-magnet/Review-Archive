/* eslint-disable @next/next/no-img-element -- 作品カバーは任意の外部 URL / Storage を許可するため next/image を使わない */
import { cn, hueFromString } from "@/lib/utils";
import { mediaTypeLabel } from "@/lib/constants";

/** カバー画像。未設定の場合はタイトルから生成したグラデーションを表示する */
export function WorkCover({
  title,
  mediaType,
  coverUrl,
  className,
  size = "md",
}: {
  title: string;
  mediaType: string;
  coverUrl: string | null;
  className?: string;
  size?: "xs" | "sm" | "md" | "lg";
}) {
  if (coverUrl) {
    return (
      <div className={cn("relative aspect-[2/3] overflow-hidden rounded-lg bg-muted", className)}>
        <img src={coverUrl} alt={`${title} のカバー画像`} loading="lazy" className="size-full object-cover" />
      </div>
    );
  }
  const hue = hueFromString(title);
  return (
    <div
      role="img"
      aria-label={`${title}（画像なし）`}
      className={cn("relative flex aspect-[2/3] flex-col justify-between overflow-hidden rounded-lg p-3", className)}
      style={{
        background: `linear-gradient(150deg, oklch(0.42 0.09 ${hue}) 0%, oklch(0.24 0.05 ${(hue + 40) % 360}) 100%)`,
      }}
    >
      {size !== "xs" && (
        <span className="text-[10px] font-semibold tracking-widest text-white/60 uppercase">{mediaTypeLabel(mediaType)}</span>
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
