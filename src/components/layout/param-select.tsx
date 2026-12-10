"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";

/** URL のクエリパラメータを切り替えるセレクト（並び替え・絞り込み用） */
export function ParamSelect({
  param,
  value,
  options,
  defaultValue = "",
  label,
  className,
}: {
  param: string;
  value: string;
  options: Record<string, string>;
  defaultValue?: string;
  label: string;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (
    <NativeSelect
      aria-label={label}
      className={cn("w-40", className)}
      value={value}
      onChange={(e) => {
        const params = new URLSearchParams(searchParams.toString());
        if (e.target.value === defaultValue) params.delete(param);
        else params.set(param, e.target.value);
        params.delete("page");
        router.push(`${pathname}${params.size ? `?${params}` : ""}`, { scroll: false });
      }}
    >
      {Object.entries(options).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </NativeSelect>
  );
}
