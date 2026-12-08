import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/csv";

describe("toCsv", () => {
  const cols = [
    { header: "タイトル", value: (r: { t: string; n: number | null; tags: string[] }) => r.t },
    { header: "点数", value: (r: { n: number | null }) => r.n },
    { header: "タグ", value: (r: { tags: string[] }) => r.tags },
  ];

  it("BOM・CRLF・ヘッダー付きで出力し、null は空欄", () => {
    expect(toCsv([{ t: "作品", n: null, tags: [] }], cols)).toBe("﻿タイトル,点数,タグ\r\n作品,,\r\n");
  });

  it("カンマ・改行・引用符をエスケープする", () => {
    const csv = toCsv([{ t: 'a,"b"\nc', n: 8, tags: ["SF", "名作"] }], cols);
    expect(csv).toContain('"a,""b""\nc",8,"SF, 名作"');
  });

  it("数式として解釈される先頭文字を無害化する", () => {
    expect(toCsv([{ t: "=HYPERLINK(1)", n: -1, tags: ["@x"] }], cols)).toContain("'=HYPERLINK(1),'-1,'@x");
  });
});
