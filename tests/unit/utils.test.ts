import { describe, expect, it } from "vitest";
import { clampPage, firstParam, formatRelativeTime, hueFromString, sanitizeSearchQuery, splitList } from "@/lib/utils";
import { isProtectedPath } from "@/lib/supabase/proxy";
import { isActivePath } from "@/components/layout/nav-items";

describe("splitList", () => {
  it("カンマ・読点・改行で分割し、空要素と重複（大文字小文字無視）を除く", () => {
    expect(splitList("SF, ファンタジー、sf\n\n 日常 ,")).toEqual(["SF", "ファンタジー", "日常"]);
    expect(splitList("")).toEqual([]);
    expect(splitList(null)).toEqual([]);
  });
});

describe("sanitizeSearchQuery", () => {
  it("PostgREST のフィルタ構文に影響する文字を取り除く", () => {
    expect(sanitizeSearchQuery("  a%b_c,(d)  ")).toBe("a b c d");
    expect(sanitizeSearchQuery("x".repeat(300))).toHaveLength(100);
  });
});

describe("formatRelativeTime", () => {
  const now = new Date("2026-12-06T12:00:00Z");
  it("相対時刻を返す", () => {
    expect(formatRelativeTime("2026-12-06T11:59:30Z", now)).toBe("たった今");
    expect(formatRelativeTime("2026-12-06T11:15:00Z", now)).toBe("45分前");
    expect(formatRelativeTime("2026-12-06T07:00:00Z", now)).toBe("5時間前");
    expect(formatRelativeTime("2026-12-03T12:00:00Z", now)).toBe("3日前");
  });
  it("7日以上前は日付表示", () => {
    expect(formatRelativeTime("2026-11-01T00:00:00Z", now)).toMatch(/2026/);
  });
});

describe("clampPage / firstParam", () => {
  it("不正なページ番号は1にする", () => {
    expect(clampPage(undefined)).toBe(1);
    expect(clampPage("abc")).toBe(1);
    expect(clampPage("-2")).toBe(1);
    expect(clampPage("3")).toBe(3);
    expect(clampPage("99999")).toBe(1000);
  });
  it("配列パラメータは先頭を返す", () => {
    expect(firstParam(["a", "b"])).toBe("a");
    expect(firstParam("x")).toBe("x");
  });
});

describe("hueFromString", () => {
  it("同じ文字列からは同じ色相を返す", () => {
    expect(hueFromString("蒼穹のレゾナンス")).toBe(hueFromString("蒼穹のレゾナンス"));
    expect(hueFromString("abc")).toBeGreaterThanOrEqual(0);
    expect(hueFromString("abc")).toBeLessThan(360);
  });
});

describe("isProtectedPath", () => {
  it("ログイン必須ページを判定する", () => {
    expect(isProtectedPath("/library")).toBe(true);
    expect(isProtectedPath("/settings")).toBe(true);
    expect(isProtectedPath("/works/new")).toBe(true);
    expect(isProtectedPath("/works/abc/edit")).toBe(true);
    expect(isProtectedPath("/reviews/new")).toBe(true);
    expect(isProtectedPath("/reviews/abc/edit")).toBe(true);
    expect(isProtectedPath("/admin/users")).toBe(true);
    expect(isProtectedPath("/feed")).toBe(true);
    expect(isProtectedPath("/reviews/abc")).toBe(false);
    expect(isProtectedPath("/explore")).toBe(false);
    expect(isProtectedPath("/statistics")).toBe(false);
    expect(isProtectedPath("/works")).toBe(false);
    expect(isProtectedPath("/works/abc")).toBe(false);
    expect(isProtectedPath("/libraryx")).toBe(false);
    expect(isProtectedPath("/")).toBe(false);
  });
});

describe("isActivePath", () => {
  it("ホームは完全一致、その他は前方一致", () => {
    expect(isActivePath("/", "/")).toBe(true);
    expect(isActivePath("/works", "/")).toBe(false);
    expect(isActivePath("/works/123", "/works")).toBe(true);
    expect(isActivePath("/worksx", "/works")).toBe(false);
  });
  it("マイプロフィールは自分のユーザーページでアクティブ", () => {
    expect(isActivePath("/users/demo", "/profile", "/users/demo")).toBe(true);
    expect(isActivePath("/users/aoi", "/profile", "/users/demo")).toBe(false);
  });
});
