"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { NativeSelect } from "@/components/ui/native-select";

export function LibrarySortSelect({ value }: { value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (
    <NativeSelect
      aria-label="並び替え"
      className="w-40"
      value={value}
      onChange={(e) => {
        const params = new URLSearchParams(searchParams.toString());
        if (e.target.value === "updated") params.delete("sort");
        else params.set("sort", e.target.value);
        router.push(`${pathname}${params.size ? `?${params}` : ""}`);
      }}
    >
      <option value="updated">更新日順</option>
      <option value="title">タイトル順</option>
      <option value="release">公開日順</option>
      <option value="rating">自分の評価順</option>
    </NativeSelect>
  );
}
