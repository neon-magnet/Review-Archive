"use client";

import { Fragment, useState } from "react";
import { parseMarkdown, type Block, type Inline } from "@/lib/markdown";
import { cn } from "@/lib/utils";

/** 部分ネタバレ（||text||）。クリックで表示 */
function InlineSpoiler({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  if (open) return <span className="rounded bg-amber-500/10 px-0.5">{children}</span>;
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="rounded bg-muted-foreground/80 px-1 text-transparent transition hover:bg-muted-foreground/60 focus-visible:ring-2 focus-visible:ring-ring [&_*]:text-transparent"
      aria-label="ネタバレを表示"
      title="クリックでネタバレを表示"
    >
      {children}
    </button>
  );
}

function renderInline(nodes: Inline[]): React.ReactNode {
  return nodes.map((n, i) => {
    switch (n.type) {
      case "text":
        return <Fragment key={i}>{n.value}</Fragment>;
      case "br":
        return <br key={i} />;
      case "strong":
        return <strong key={i}>{renderInline(n.children)}</strong>;
      case "em":
        return <em key={i}>{renderInline(n.children)}</em>;
      case "del":
        return <del key={i}>{renderInline(n.children)}</del>;
      case "code":
        return (
          <code key={i} className="rounded bg-muted px-1 py-0.5 text-[0.9em]">
            {n.value}
          </code>
        );
      case "spoiler":
        return <InlineSpoiler key={i}>{renderInline(n.children)}</InlineSpoiler>;
      case "link":
        return (
          <a key={i} href={n.href} target="_blank" rel="noopener noreferrer nofollow ugc" className="text-primary underline underline-offset-2">
            {renderInline(n.children)}
          </a>
        );
    }
  });
}

function renderBlocks(blocks: Block[]): React.ReactNode {
  return blocks.map((b, i) => {
    switch (b.type) {
      case "heading": {
        const Tag = (["h3", "h4", "h5"] as const)[b.level - 1];
        return (
          <Tag key={i} className={cn("font-bold", b.level === 1 ? "text-lg" : b.level === 2 ? "text-base" : "text-sm")}>
            {renderInline(b.children)}
          </Tag>
        );
      }
      case "paragraph":
        return <p key={i}>{renderInline(b.children)}</p>;
      case "list": {
        const Tag = b.ordered ? "ol" : "ul";
        return (
          <Tag key={i} className={cn("space-y-1 pl-5", b.ordered ? "list-decimal" : "list-disc")}>
            {b.items.map((item, j) => (
              <li key={j}>{renderInline(item)}</li>
            ))}
          </Tag>
        );
      }
      case "quote":
        return (
          <blockquote key={i} className="space-y-2 border-l-2 border-primary/50 pl-3 text-muted-foreground">
            {renderBlocks(b.children)}
          </blockquote>
        );
      case "hr":
        return <hr key={i} className="border-border" />;
    }
  });
}

/** レビュー本文（Markdown）。生 HTML は描画しない */
export function MarkdownBody({ source, className }: { source: string; className?: string }) {
  return <div className={cn("space-y-3 text-sm leading-relaxed break-words", className)}>{renderBlocks(parseMarkdown(source))}</div>;
}
