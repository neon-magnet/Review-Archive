"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { WORK_SORTS, defaultWorkSort, resolveWorkSort, type CategoryInfo } from "@/lib/constants";
import type { Genre } from "@/lib/data/types";
import { cn } from "@/lib/utils";

/** URL クエリと同期する作品検索フォーム（タイトル・別名・カテゴリ・ジャンル・タグ・制作者・公開年・並び替え） */
export function WorkFilters({ categories, genres }: { categories: CategoryInfo[]; genres: Genre[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [creator, setCreator] = useState(searchParams.get("creator") ?? "");
  const [year, setYear] = useState(searchParams.get("year") ?? "");

  const push = (params: URLSearchParams) => {
    params.delete("page");
    startTransition(() => router.push(`${pathname}${params.size ? `?${params}` : ""}`));
  };
  const update = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    push(params);
  };

  const category = searchParams.get("category") ?? "";
  const genre = searchParams.get("genre") ?? "";
  const activeQ = searchParams.get("q");
  const sort = resolveWorkSort(searchParams.get("sort"), activeQ);
  const sortDefault = defaultWorkSort(activeQ);
  const tag = searchParams.get("tag");
  const thisYear = new Date().getFullYear();

  return (
    <div className={cn("space-y-3", pending && "opacity-70")} aria-busy={pending}>
      <form
        role="search"
        className="grid gap-2 sm:grid-cols-[1fr_12rem_8rem_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          const params = new URLSearchParams(searchParams.toString());
          for (const [k, v] of [["q", q], ["creator", creator], ["year", year]] as const) {
            if (v.trim()) params.set(k, v.trim());
            else params.delete(k);
          }
          push(params);
        }}
      >
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="タイトル・別名・タグで検索"
          aria-label="キーワード"
          maxLength={100}
        />
        <Input value={creator} onChange={(e) => setCreator(e.target.value)} placeholder="制作者（作者・監督・開発…）" aria-label="制作者" maxLength={100} />
        <Input
          value={year}
          onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
          inputMode="numeric"
          placeholder="公開年"
          aria-label="公開年"
        />
        <Button type="submit" disabled={pending}>
          <Search />
          検索
        </Button>
      </form>
      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="カテゴリ">
        {[{ code: "", name: "すべて" }, ...categories].map((m) => (
          <Button
            key={m.code || "all"}
            aria-pressed={category === m.code}
            size="sm"
            variant={category === m.code ? "default" : "secondary"}
            className="shrink-0 rounded-full"
            onClick={() => update("category", m.code || null)}
          >
            {m.name}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect aria-label="ジャンル" className="w-40" value={genre} onChange={(e) => update("genre", e.target.value || null)}>
          <option value="">ジャンル: すべて</option>
          {genres.map((g) => (
            <option key={g.id} value={g.slug}>
              {g.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="並び替え" className="w-40" value={sort} onChange={(e) => update("sort", e.target.value === sortDefault ? null : e.target.value)}>
          {Object.entries(WORK_SORTS)
            .filter(([value]) => value !== "relevance" || sortDefault === "relevance")
            .map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
        {tag && (
          <Button variant="outline" size="sm" className="rounded-full" onClick={() => update("tag", null)} aria-label={`タグ ${tag} の絞り込みを解除`}>
            #{tag}
            <X />
          </Button>
        )}
        {searchParams.get("year") && Number(searchParams.get("year")) > thisYear + 5 && (
          <span className="text-xs text-amber-300">公開年が未来の値になっています</span>
        )}
        {searchParams.size > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setQ("");
              setCreator("");
              setYear("");
              startTransition(() => router.push(pathname));
            }}
          >
            条件をクリア
          </Button>
        )}
      </div>
    </div>
  );
}
