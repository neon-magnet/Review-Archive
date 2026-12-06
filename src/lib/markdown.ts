/**
 * レビュー本文用の最小限の Markdown パーサ。
 *
 * - 生 HTML は一切解釈せずテキストとして扱う（XSS 対策。描画は React 要素のみで行う）
 * - 対応記法: 見出し(# 〜 ###) / 箇条書き(- *) / 番号付きリスト(1.) / 引用(>) / 区切り線(---)
 *             太字(**) / 斜体(*) / 打ち消し(~~) / インラインコード(`) / リンク([text](https://...))
 *             ネタバレ(||text||) … 部分的なネタバレ伏せ字
 */

export type Inline =
  | { type: "text"; value: string }
  | { type: "strong"; children: Inline[] }
  | { type: "em"; children: Inline[] }
  | { type: "del"; children: Inline[] }
  | { type: "code"; value: string }
  | { type: "spoiler"; children: Inline[] }
  | { type: "link"; href: string; children: Inline[] }
  | { type: "br" };

export type Block =
  | { type: "heading"; level: 1 | 2 | 3; children: Inline[] }
  | { type: "paragraph"; children: Inline[] }
  | { type: "list"; ordered: boolean; items: Inline[][] }
  | { type: "quote"; children: Block[] }
  | { type: "hr" };

const SAFE_URL = /^https?:\/\/[^\s<>"']+$/i;

export function isSafeUrl(url: string): boolean {
  return SAFE_URL.test(url);
}

type InlineRule = { open: string; close: string; type: "strong" | "del" | "spoiler" | "em" };
const PAIRED: InlineRule[] = [
  { open: "||", close: "||", type: "spoiler" },
  { open: "**", close: "**", type: "strong" },
  { open: "~~", close: "~~", type: "del" },
  { open: "*", close: "*", type: "em" },
];

export function parseInline(src: string, depth = 0): Inline[] {
  const out: Inline[] = [];
  let buf = "";
  const flush = () => {
    if (buf) out.push({ type: "text", value: buf });
    buf = "";
  };
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === "\\" && i + 1 < src.length && /[\\`*_~|[\]()#>-]/.test(src[i + 1])) {
      buf += src[i + 1];
      i += 2;
      continue;
    }
    if (ch === "\n") {
      flush();
      out.push({ type: "br" });
      i++;
      continue;
    }
    if (ch === "`") {
      const end = src.indexOf("`", i + 1);
      if (end > i + 1) {
        flush();
        out.push({ type: "code", value: src.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    if (ch === "[" && depth < 4) {
      const m = /^\[([^\]\n]+)\]\(([^)\s]+)\)/.exec(src.slice(i));
      if (m && isSafeUrl(m[2])) {
        flush();
        out.push({ type: "link", href: m[2], children: parseInline(m[1], depth + 1) });
        i += m[0].length;
        continue;
      }
    }
    let matched = false;
    if (depth < 4) {
      for (const rule of PAIRED) {
        if (!src.startsWith(rule.open, i)) continue;
        const start = i + rule.open.length;
        const end = src.indexOf(rule.close, start);
        // 空の強調や、前後が空白だけのものは記法として扱わない
        if (end > start && src.slice(start, end).trim() && !/^\s/.test(src[start])) {
          flush();
          out.push({ type: rule.type, children: parseInline(src.slice(start, end), depth + 1) });
          i = end + rule.close.length;
          matched = true;
        }
        break;
      }
    }
    if (matched) continue;
    buf += ch;
    i++;
  }
  flush();
  return out;
}

export function parseMarkdown(src: string, depth = 0): Block[] {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  const isBlockStart = (line: string) =>
    /^#{1,3}\s/.test(line) || /^\s*[-*]\s+/.test(line) || /^\s*\d+[.)]\s+/.test(line) || /^>/.test(line) ||
    /^\s*(-{3,}|\*{3,})\s*$/.test(line);

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      blocks.push({ type: "heading", level: heading[1].length as 1 | 2 | 3, children: parseInline(heading[2].trim()) });
      i++;
      continue;
    }
    if (/^>/.test(line) && depth < 3) {
      const quoted: string[] = [];
      while (i < lines.length && /^>/.test(lines[i])) {
        quoted.push(lines[i].replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ type: "quote", children: parseMarkdown(quoted.join("\n"), depth + 1) });
      continue;
    }
    const bullet = /^\s*[-*]\s+/;
    const ordered = /^\s*\d+[.)]\s+/;
    if (bullet.test(line) || ordered.test(line)) {
      const isOrdered = ordered.test(line);
      const re = isOrdered ? ordered : bullet;
      const items: Inline[][] = [];
      while (i < lines.length && re.test(lines[i])) {
        items.push(parseInline(lines[i].replace(re, "").trim()));
        i++;
      }
      blocks.push({ type: "list", ordered: isOrdered, items });
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && (para.length === 0 || !isBlockStart(lines[i]))) {
      para.push(lines[i]);
      i++;
    }
    blocks.push({ type: "paragraph", children: parseInline(para.join("\n")) });
  }
  return blocks;
}

/** 一覧表示用のプレーンテキスト（記法とネタバレ部分を除去） */
export function toPlainText(src: string, maxLength = 200): string {
  const text = src
    .replace(/\|\|[^|]+\|\|/g, "（ネタバレ）")
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^\s*([-*]|\d+[.)])\s+/gm, "・")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/(\*\*|~~|`|\*)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;
}

export function hasInlineSpoiler(src: string): boolean {
  return /\|\|[^|\n]+\|\|/.test(src);
}
