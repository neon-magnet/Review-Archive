import { describe, expect, it } from "vitest";
import { hasInlineSpoiler, isSafeUrl, parseInline, parseMarkdown, toPlainText } from "@/lib/markdown";

describe("parseInline", () => {
  it("太字・斜体・打ち消し・コード", () => {
    expect(parseInline("**a** *b* ~~c~~ `d`")).toEqual([
      { type: "strong", children: [{ type: "text", value: "a" }] },
      { type: "text", value: " " },
      { type: "em", children: [{ type: "text", value: "b" }] },
      { type: "text", value: " " },
      { type: "del", children: [{ type: "text", value: "c" }] },
      { type: "text", value: " " },
      { type: "code", value: "d" },
    ]);
  });
  it("||ネタバレ|| をスポイラーとして解釈する", () => {
    expect(parseInline("犯人は||執事||だった")).toEqual([
      { type: "text", value: "犯人は" },
      { type: "spoiler", children: [{ type: "text", value: "執事" }] },
      { type: "text", value: "だった" },
    ]);
  });
  it("http(s) 以外のリンクはリンクにしない（javascript: など）", () => {
    expect(parseInline("[x](https://example.com)")).toEqual([
      { type: "link", href: "https://example.com", children: [{ type: "text", value: "x" }] },
    ]);
    const evil = parseInline("[x](javascript:alert(1))");
    expect(evil.some((n) => n.type === "link")).toBe(false);
  });
  it("HTML タグはテキストのまま扱う", () => {
    expect(parseInline("<script>alert(1)</script>")).toEqual([{ type: "text", value: "<script>alert(1)</script>" }]);
  });
  it("バックスラッシュでエスケープできる", () => {
    expect(parseInline("\\*not em\\*")).toEqual([{ type: "text", value: "*not em*" }]);
  });
  it("閉じられていない記号はそのまま", () => {
    expect(parseInline("**open")).toEqual([{ type: "text", value: "**open" }]);
  });
});

describe("parseMarkdown", () => {
  it("見出し・リスト・引用・区切り線・段落", () => {
    const blocks = parseMarkdown("# 見出し\n\n- a\n- b\n\n1. x\n2. y\n\n> 引用\n\n---\n\n本文");
    expect(blocks.map((b) => b.type)).toEqual(["heading", "list", "list", "quote", "hr", "paragraph"]);
    const ordered = blocks[2];
    expect(ordered.type === "list" && ordered.ordered).toBe(true);
  });
  it("空文字は空配列", () => {
    expect(parseMarkdown("")).toEqual([]);
  });
});

describe("toPlainText / hasInlineSpoiler / isSafeUrl", () => {
  it("記法とネタバレ部分を除去して要約する", () => {
    expect(toPlainText("## タイトル\n**最高**でした。||結末||は意外")).toBe("タイトル 最高でした。（ネタバレ）は意外");
    expect(toPlainText("あ".repeat(10), 5)).toBe("あああああ…");
  });
  it("部分ネタバレを検出する", () => {
    expect(hasInlineSpoiler("a ||b|| c")).toBe(true);
    expect(hasInlineSpoiler("a || b")).toBe(false);
  });
  it("URL の安全性", () => {
    expect(isSafeUrl("https://example.com/a?b=1")).toBe(true);
    expect(isSafeUrl("http://example.com")).toBe(true);
    expect(isSafeUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeUrl("data:text/html,x")).toBe(false);
    expect(isSafeUrl("https://exa mple.com")).toBe(false);
  });
});
