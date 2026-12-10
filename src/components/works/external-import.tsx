"use client";

/* eslint-disable @next/next/no-img-element -- 外部 API の画像 URL を表示するため */
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Download, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { CategoryInfo } from "@/lib/constants";
import { EXTERNAL_SOURCE_LABELS, type ExternalSearchResult, type ExternalSource } from "@/lib/external/types";
import { importExternalWork } from "@/app/actions/works";
import { ExternalSourceBadge } from "./badges";

type Result = ExternalSearchResult & { existing_work_id: string | null };
type ProviderStatus = { source: ExternalSource; label: string; configured: boolean; error?: string };

/**
 * 外部 API（TMDB / AniList / Google Books / RAWG）から作品を検索して取り込む。
 * API が使えない場合でも、手動登録フォームで登録できる。
 */
export function ExternalImport({ categories, onManual }: { categories: CategoryInfo[]; onManual: () => void }) {
  const router = useRouter();
  const [category, setCategory] = useState(categories[0]?.code ?? "anime");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState<string | null>(null);
  const [results, setResults] = useState<Result[] | null>(null);
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [error, setError] = useState<string | null>(null);

  const search = async () => {
    if (!q.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/external/search?category=${category}&q=${encodeURIComponent(q.trim())}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "検索に失敗しました");
        setResults(null);
        return;
      }
      setResults(json.results);
      setProviders(json.providers);
    } catch {
      setError("通信に失敗しました。ネットワーク接続を確認してください");
    } finally {
      setLoading(false);
    }
  };

  const doImport = async (r: Result) => {
    setImporting(`${r.source}:${r.external_id}`);
    const res = await importExternalWork({ source: r.source, id: r.external_id, category: r.category });
    setImporting(null);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.data.existed ? "既に登録済みの作品です" : "作品を取り込みました");
    router.push(`/works/${res.data.id}`);
  };

  const supported = providers.length > 0 || results !== null;

  return (
    <div className="space-y-4">
      <form
        className="grid gap-2 sm:grid-cols-[10rem_1fr_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <NativeSelect aria-label="カテゴリ" value={category} onChange={(e) => setCategory(e.target.value)}>
          {categories.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </NativeSelect>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="作品名で外部データベースを検索" aria-label="外部検索キーワード" maxLength={100} />
        <Button type="submit" disabled={loading || !q.trim()}>
          {loading ? <Loader2 className="animate-spin" /> : <Search />}
          検索
        </Button>
      </form>

      {error && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {providers.length > 0 && (
        <ul className="flex flex-wrap gap-2 text-xs" aria-label="外部 API の状態">
          {providers.map((p) => (
            <li
              key={p.source}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${p.error ? "border-amber-500/40 text-amber-300" : "text-emerald-300"}`}
            >
              {p.error ? <AlertTriangle className="size-3" /> : <CheckCircle2 className="size-3" />}
              {EXTERNAL_SOURCE_LABELS[p.source]}
              {p.error && `: ${p.error}`}
            </li>
          ))}
        </ul>
      )}

      {results && results.length === 0 && (
        <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          外部データベースで見つかりませんでした。
          <Button variant="link" className="px-1" onClick={onManual}>
            手動で登録する
          </Button>
        </div>
      )}

      {results && results.length > 0 && (
        <ul className="divide-y rounded-xl border bg-card" data-testid="external-results">
          {results.map((r) => {
            const key = `${r.source}:${r.external_id}`;
            return (
              <li key={key} className="flex gap-3 p-3">
                <div className="h-24 w-16 shrink-0 overflow-hidden rounded bg-muted">
                  {r.cover_image_url && <img src={r.cover_image_url} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-medium">{r.title}</p>
                  <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <ExternalSourceBadge source={r.source} />
                    {r.original_title && <span>{r.original_title}</span>}
                    {r.year && <span>{r.year}年</span>}
                  </p>
                  {r.summary && <p className="line-clamp-2 text-xs text-muted-foreground">{r.summary}</p>}
                </div>
                <div className="shrink-0 self-center">
                  {r.existing_work_id ? (
                    <Button asChild size="sm" variant="secondary">
                      <Link href={`/works/${r.existing_work_id}`}>登録済み</Link>
                    </Button>
                  ) : (
                    <Button size="sm" disabled={importing !== null} onClick={() => void doImport(r)}>
                      {importing === key ? <Loader2 className="animate-spin" /> : <Download />}
                      取り込む
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-xs text-muted-foreground">
        {supported ? "取り込んだ作品は外部データの出典が表示され、登録後に手動で修正できます。" : "外部 API で作品情報を検索して取り込めます。"}
        外部 API が利用できない場合は
        <Button variant="link" className="h-auto px-1 text-xs" onClick={onManual}>
          手動登録
        </Button>
        をご利用ください。
      </p>
    </div>
  );
}
