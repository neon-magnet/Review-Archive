"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { NativeSelect } from "@/components/ui/native-select";

export function ReviewSortSelect({ value }: { value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (
    <NativeSelect
      aria-label="レビューの並び替え"
      className="w-36"
      value={value}
      onChange={(e) => {
        const params = new URLSearchParams(searchParams.toString());
        if (e.target.value === "newest") params.delete("sort");
        else params.set("sort", e.target.value);
        params.delete("page");
        router.push(`${pathname}${params.size ? `?${params}` : ""}`, { scroll: false });
      }}
    >
      <option value="newest">新しい順</option>
      <option value="rating_high">評価が高い順</option>
      <option value="rating_low">評価が低い順</option>
    </NativeSelect>
  );
}
