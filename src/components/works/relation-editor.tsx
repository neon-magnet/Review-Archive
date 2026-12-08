"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Link2, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { FormField } from "@/components/ui/form-field";
import { Badge } from "@/components/ui/badge";
import { addWorkRelation, deleteWorkRelation, searchWorksForPicker, type WorkPickerItem } from "@/app/actions/franchise";
import { RELATION_TYPE_LABELS, WORK_RELATION_TYPES, type WorkRelationType } from "@/lib/franchise";
import { categoryLabel } from "@/lib/constants";

/** 作品関係の登録フォーム（どちらかの作品の登録者・管理者にのみ表示。権限は DB 側でも検証） */
export function RelationEditor({ workId, workTitle }: { workId: string; workTitle: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<WorkPickerItem[] | null>(null);
  const [other, setOther] = useState<WorkPickerItem | null>(null);
  const [type, setType] = useState<WorkRelationType>("adaptation");
  const [direction, setDirection] = useState<"this_is" | "other_is">("other_is");
  const [coverage, setCoverage] = useState("");
  const [continuation, setContinuation] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const search = () =>
    startTransition(async () => {
      const res = await searchWorksForPicker(query);
      if (!res.ok) return void toast.error(res.error);
      setResults(res.data.filter((w) => w.id !== workId));
    });

  const submit = () =>
    startTransition(async () => {
      if (!other) return void setErrors({ other_work_id: "作品を選択してください" });
      const res = await addWorkRelation(workId, { other_work_id: other.id, type, direction, coverage, continuation });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        return void toast.error(res.error);
      }
      toast.success("作品を関連付けました");
      setOther(null);
      setResults(null);
      setQuery("");
      setCoverage("");
      setContinuation("");
      setErrors({});
      router.refresh();
    });

  const typeLabel = RELATION_TYPE_LABELS[type].replace(/（.*）/, "");
  const sentence = other
    ? direction === "this_is"
      ? `「${workTitle}」は「${other.title}」の${typeLabel}`
      : `「${other.title}」は「${workTitle}」の${typeLabel}`
    : null;

  return (
    <div className="space-y-4" data-testid="relation-editor">
      <FormField id="relation-search" label="関連付ける作品" error={errors.other_work_id}>
        <div className="flex gap-2">
          <Input
            id="relation-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                search();
              }
            }}
            placeholder="タイトルで検索"
            maxLength={100}
          />
          <Button type="button" variant="outline" onClick={search} disabled={pending || !query.trim()}>
            <Search />
            検索
          </Button>
        </div>
      </FormField>
      {results && (
        <ul className="max-h-60 space-y-1 overflow-y-auto rounded-md border p-1" aria-label="検索結果">
          {results.length === 0 && <li className="p-2 text-sm text-muted-foreground">見つかりませんでした</li>}
          {results.map((w) => (
            <li key={w.id}>
              <button
                type="button"
                onClick={() => setOther(w)}
                aria-pressed={other?.id === w.id}
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent aria-pressed:bg-primary/15"
              >
                <Badge variant="outline">{categoryLabel(w.category)}</Badge>
                <span className="truncate">{w.title}</span>
                {w.release_date && <span className="ml-auto shrink-0 text-xs text-muted-foreground">{w.release_date.slice(0, 4)}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="relation-direction" label="向き">
          <NativeSelect id="relation-direction" value={direction} onChange={(e) => setDirection(e.target.value as typeof direction)}>
            <option value="other_is">選んだ作品が、この作品の…</option>
            <option value="this_is">この作品が、選んだ作品の…</option>
          </NativeSelect>
        </FormField>
        <FormField id="relation-type" label="関係">
          <NativeSelect id="relation-type" value={type} onChange={(e) => setType(e.target.value as WorkRelationType)}>
            {WORK_RELATION_TYPES.map((t) => (
              <option key={t} value={t}>
                {RELATION_TYPE_LABELS[t]}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField id="relation-coverage" label="範囲（任意）" description="例: 原作1〜5巻に相当" error={errors.coverage}>
          <Input id="relation-coverage" value={coverage} onChange={(e) => setCoverage(e.target.value)} maxLength={100} />
        </FormField>
        <FormField id="relation-continuation" label="続き（任意）" description="例: 続きは原作6巻から" error={errors.continuation}>
          <Input id="relation-continuation" value={continuation} onChange={(e) => setContinuation(e.target.value)} maxLength={100} />
        </FormField>
      </div>
      {sentence && <p className="text-sm text-muted-foreground" data-testid="relation-preview">{sentence}</p>}
      <Button type="button" onClick={submit} disabled={pending || !other}>
        <Link2 />
        関連付ける
      </Button>
    </div>
  );
}

export function DeleteRelationButton({ workId, relationId }: { workId: string; relationId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={pending}
      aria-label="関連付けを解除"
      onClick={() =>
        startTransition(async () => {
          const res = await deleteWorkRelation(workId, relationId);
          if (!res.ok) return void toast.error(res.error);
          toast.success("関連付けを解除しました");
          router.refresh();
        })
      }
    >
      <Trash2 />
      解除
    </Button>
  );
}
