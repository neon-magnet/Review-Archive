/* eslint-disable @next/next/no-img-element -- 非公開バケットの署名付き URL を表示するため */
import { ImageOff } from "lucide-react";

export function ReviewImages({ images }: { images: Array<{ id: string; url: string | null; alt: string | null }> }) {
  if (images.length === 0) return null;
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="添付画像">
      {images.map((img) => (
        <li key={img.id} className="aspect-square overflow-hidden rounded-md border bg-muted">
          {img.url ? (
            <a href={img.url} target="_blank" rel="noopener noreferrer">
              <img src={img.url} alt={img.alt ?? "レビューの添付画像"} loading="lazy" className="size-full object-cover" />
            </a>
          ) : (
            <span className="flex size-full items-center justify-center text-muted-foreground" aria-label="画像を読み込めませんでした">
              <ImageOff className="size-5" />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
