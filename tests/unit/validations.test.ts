import { describe, expect, it } from "vitest";
import {
  detailsToForm,
  formatExternalIds,
  isValidDate,
  normalizeDetails,
  parseExternalIds,
  toSaveWorkPayload,
  workFormSchema,
  type WorkFormValues,
} from "@/lib/validations/work";
import { commentFormSchema, reviewFormSchema } from "@/lib/validations/review";
import { libraryFormSchema, toLibraryRow } from "@/lib/validations/library";
import { signupSchema } from "@/lib/validations/auth";
import { profileFormSchema } from "@/lib/validations/profile";

const baseWork: WorkFormValues = {
  media_type: "manga",
  title: "  テスト作品  ",
  aliases: "Test Work, テスト",
  synopsis: "あらすじ",
  cover_url: "",
  release_date: "2024-02-29",
  status: "ongoing",
  tags: "SF, ファンタジー, sf",
  creators: [
    { name: "山田太郎", role: "author" },
    { name: "  ", role: "artist" },
  ],
  details: { publisher: "架空書房", volumes: "12", magazine: "" },
  external_ids: "anilist: 123\nMAL = 456",
};

describe("workFormSchema", () => {
  it("正しい入力を受け付ける", () => {
    expect(workFormSchema.safeParse(baseWork).success).toBe(true);
  });

  it("タイトル必須", () => {
    const r = workFormSchema.safeParse({ ...baseWork, title: "   " });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual(["title"]);
  });

  it("ジャンル固有の数値項目を検証する", () => {
    const r = workFormSchema.safeParse({ ...baseWork, details: { volumes: "1.5" } });
    expect(r.success).toBe(false);
    expect(r.error?.issues.some((i) => i.path.join(".") === "details.volumes")).toBe(true);
  });

  it("ジャンル固有の日付項目を検証する", () => {
    const r = workFormSchema.safeParse({ ...baseWork, media_type: "anime", details: { aired_to: "2024-13-01" } });
    expect(r.success).toBe(false);
  });

  it("タグは15個まで", () => {
    const tags = Array.from({ length: 16 }, (_, i) => `tag${i}`).join(",");
    expect(workFormSchema.safeParse({ ...baseWork, tags }).success).toBe(false);
  });

  it("カバー URL は http(s) のみ", () => {
    expect(workFormSchema.safeParse({ ...baseWork, cover_url: "javascript:alert(1)" }).success).toBe(false);
    expect(workFormSchema.safeParse({ ...baseWork, cover_url: "https://example.com/a.jpg" }).success).toBe(true);
  });

  it("外部 ID の形式を検証する", () => {
    expect(workFormSchema.safeParse({ ...baseWork, external_ids: "invalid line" }).success).toBe(false);
  });
});

describe("toSaveWorkPayload", () => {
  it("フォーム値を RPC 引数に正規化する", () => {
    const payload = toSaveWorkPayload(workFormSchema.parse(baseWork));
    expect(payload.work.title).toBe("テスト作品");
    expect(payload.work.aliases).toEqual(["Test Work", "テスト"]);
    expect(payload.work.details).toEqual({ publisher: "架空書房", volumes: 12 });
    expect(payload.work.external_ids).toEqual({ anilist: "123", mal: "456" });
    expect(payload.tags).toEqual(["SF", "ファンタジー"]);
    expect(payload.creators).toEqual([{ name: "山田太郎", role: "author" }]);
  });
});

describe("details の相互変換", () => {
  it("normalizeDetails → detailsToForm で元に戻る", () => {
    const form = { platforms: "PC, PS5", play_time: "40", game_genre: "RPG" };
    const json = normalizeDetails("game", form);
    expect(json).toEqual({ platforms: ["PC", "PS5"], play_time: 40, game_genre: "RPG" });
    expect(detailsToForm("game", json)).toEqual(form);
  });
  it("定義されていないジャンルの項目は捨てる", () => {
    expect(normalizeDetails("movie", { volumes: "3" })).toEqual({});
    expect(normalizeDetails("unknown_type", { a: "b" })).toEqual({});
  });
});

describe("external ids", () => {
  it("parse / format", () => {
    expect(parseExternalIds("tmdb: 1\n\n imdb : tt0001 ")).toEqual({ tmdb: "1", imdb: "tt0001" });
    expect(formatExternalIds({ tmdb: "1" })).toBe("tmdb: 1");
  });
});

describe("isValidDate", () => {
  it("存在しない日付を弾く", () => {
    expect(isValidDate("2024-02-29")).toBe(true);
    expect(isValidDate("2023-02-29")).toBe(false);
    expect(isValidDate("2024/01/01")).toBe(false);
  });
});

describe("reviewFormSchema", () => {
  it("評価は1〜10の整数", () => {
    const ok = { rating: 7, title: "", body: "良かった", has_spoilers: false };
    expect(reviewFormSchema.safeParse(ok).success).toBe(true);
    expect(reviewFormSchema.safeParse({ ...ok, rating: 0 }).success).toBe(false);
    expect(reviewFormSchema.safeParse({ ...ok, rating: 11 }).success).toBe(false);
    expect(reviewFormSchema.safeParse({ ...ok, rating: 7.5 }).success).toBe(false);
  });
  it("本文は10000文字まで", () => {
    expect(reviewFormSchema.safeParse({ rating: 5, title: "", body: "a".repeat(10001), has_spoilers: false }).success).toBe(false);
  });
});

describe("commentFormSchema", () => {
  it("空白のみは不可", () => {
    expect(commentFormSchema.safeParse({ body: "   " }).success).toBe(false);
  });
});

describe("libraryFormSchema", () => {
  const base = { status: "in_progress" as const, progress: "3", is_favorite: true, started_on: "2024-01-01", finished_on: "", note: "" };
  it("正しい入力を行データに変換する", () => {
    const parsed = libraryFormSchema.parse(base);
    expect(toLibraryRow(parsed)).toEqual({
      status: "in_progress",
      progress: 3,
      is_favorite: true,
      started_on: "2024-01-01",
      finished_on: null,
      note: null,
    });
  });
  it("完了日は開始日以降", () => {
    const r = libraryFormSchema.safeParse({ ...base, finished_on: "2023-12-31" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual(["finished_on"]);
  });
  it("不正なステータス・進捗を弾く", () => {
    expect(libraryFormSchema.safeParse({ ...base, status: "watching" }).success).toBe(false);
    expect(libraryFormSchema.safeParse({ ...base, progress: "-1" }).success).toBe(false);
  });
});

describe("signupSchema", () => {
  const base = { email: "a@example.com", username: "new_user", display_name: "新規", password: "password123", password_confirm: "password123" };
  it("正しい入力", () => {
    expect(signupSchema.safeParse(base).success).toBe(true);
  });
  it("パスワード不一致", () => {
    const r = signupSchema.safeParse({ ...base, password_confirm: "different" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual(["password_confirm"]);
  });
  it("ユーザー名の形式", () => {
    expect(signupSchema.safeParse({ ...base, username: "ab" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, username: "日本語" }).success).toBe(false);
    // 大文字は小文字に正規化される
    expect(signupSchema.parse({ ...base, username: "New_User" }).username).toBe("new_user");
  });
});

describe("profileFormSchema", () => {
  it("Web サイトは http(s) のみ", () => {
    const base = { username: "demo", display_name: "デモ", bio: "", website: "", avatar_url: "", is_library_public: true };
    expect(profileFormSchema.safeParse(base).success).toBe(true);
    expect(profileFormSchema.safeParse({ ...base, website: "ftp://x" }).success).toBe(false);
  });
});
