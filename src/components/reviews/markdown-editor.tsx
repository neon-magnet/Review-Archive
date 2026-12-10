"use client";

import { useRef, useState } from "react";
import { Bold, EyeOff, Heading2, Italic, List, ListOrdered, Quote, Strikethrough } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { MarkdownBody } from "./markdown-body";

type Action = { label: string; icon: React.ElementType; wrap?: [string, string]; line?: string };

const ACTIONS: Action[] = [
  { label: "見出し", icon: Heading2, line: "## " },
  { label: "太字", icon: Bold, wrap: ["**", "**"] },
  { label: "斜体", icon: Italic, wrap: ["*", "*"] },
  { label: "打ち消し線", icon: Strikethrough, wrap: ["~~", "~~"] },
  { label: "箇条書き", icon: List, line: "- " },
  { label: "番号付きリスト", icon: ListOrdered, line: "1. " },
  { label: "引用", icon: Quote, line: "> " },
  { label: "ネタバレ（伏せ字）", icon: EyeOff, wrap: ["||", "||"] },
];

/** Markdown 入力欄（ツールバー・プレビュー付き） */
export function MarkdownEditor({
  id,
  value,
  onChange,
  invalid,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [tab, setTab] = useState<"write" | "preview">("write");

  const apply = (action: Action) => {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: start, selectionEnd: end } = el;
    let next: string;
    let cursor: [number, number];
    if (action.wrap) {
      const [open, close] = action.wrap;
      const selected = value.slice(start, end) || "テキスト";
      next = value.slice(0, start) + open + selected + close + value.slice(end);
      cursor = [start + open.length, start + open.length + selected.length];
    } else {
      const lineStart = value.lastIndexOf("\n", start - 1) + 1;
      const block = value.slice(lineStart, end);
      const prefixed = block
        .split("\n")
        .map((l) => action.line + l)
        .join("\n");
      next = value.slice(0, lineStart) + prefixed + value.slice(end);
      cursor = [lineStart + prefixed.length, lineStart + prefixed.length];
    }
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(cursor[0], cursor[1]);
    });
  };

  return (
    <div className="overflow-hidden rounded-md border">
      <div className="flex flex-wrap items-center gap-1 border-b bg-muted/30 px-2 py-1">
        <div role="tablist" aria-label="本文の表示切り替え" className="mr-2 flex">
          {(["write", "preview"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn("rounded px-2 py-1 text-xs font-medium", tab === t ? "bg-background text-foreground" : "text-muted-foreground")}
            >
              {t === "write" ? "編集" : "プレビュー"}
            </button>
          ))}
        </div>
        {tab === "write" &&
          ACTIONS.map((a) => (
            <Button key={a.label} type="button" variant="ghost" size="icon-sm" aria-label={a.label} title={a.label} onClick={() => apply(a)}>
              <a.icon />
            </Button>
          ))}
      </div>
      {tab === "write" ? (
        <Textarea
          ref={ref}
          id={id}
          rows={12}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className="rounded-none border-0 focus-visible:ring-0"
          placeholder={"感想を自由に書いてください。\n\n## 見出し\n- 箇条書き\n**太字** / > 引用 / ||ネタバレ部分||"}
        />
      ) : (
        <div className="min-h-48 p-3">
          {value.trim() ? <MarkdownBody source={value} /> : <p className="text-sm text-muted-foreground">プレビューする内容がありません</p>}
        </div>
      )}
    </div>
  );
}
