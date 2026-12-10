import { describe, expect, it } from "vitest";
import { detailsToForm, isValidDate, normalizeDetails, toSaveWorkPayload, workFormSchema, type WorkFormValues } from "@/lib/validations/work";
import { emptyAspectScores, reviewFormSchema, toSaveReviewPayload, type ReviewFormValues } from "@/lib/validations/review";
import { libraryFormSchema, toLibraryRow, type LibraryFormValues } from "@/lib/validations/library";
import { signupSchema } from "@/lib/validations/auth";
import { profileFormSchema } from "@/lib/validations/profile";

const work = (over: Partial<WorkFormValues> = {}): WorkFormValues => ({
  category: "novel",
  title: "テスト作品",
  original_title: "",
  aliases: "",
  description: "",
  cover_image_url: "",
  release_date: "",
  status: "unknown",
  tags: "",
  genre_ids: [],
  creators: [],
  details: {},
  ...over,
});

describe("workFormSchema", () => {
  it("最小の入力で通る", () => {
    expect(workFormSchema.safeParse(work()).success).toBe(true);
  });
  it("タイトル必須・URL と日付の形式を検証", () => {
    expect(workFormSchema.safeParse(work({ title: "  " })).success).toBe(false);
    expect(workFormSchema.safeParse(work({ cover_image_url: "javascript:alert(1)" })).success).toBe(false);
    expect(workFormSchema.safeParse(work({ release_date: "2026-02-30" })).success).toBe(false);
    expect(workFormSchema.safeParse(work({ release_date: "2026-02-28" })).success).toBe(true);
  });
  it("カテゴリ固有項目の型を検証（数値・選択肢）", () => {
    expect(workFormSchema.safeParse(work({ details: { pages: "abc" } })).success).toBe(false);
    expect(workFormSchema.safeParse(work({ details: { pages: "320" } })).success).toBe(true);
    expect(workFormSchema.safeParse(work({ category: "manga", details: { serialization: "nope" } })).success).toBe(false);
    expect(workFormSchema.safeParse(work({ category: "manga", details: { serialization: "ongoing" } })).success).toBe(true);
  });
  it("タグは 15 個まで", () => {
    const tags = Array.from({ length: 16 }, (_, i) => `t${i}`).join(",");
    expect(workFormSchema.safeParse(work({ tags })).success).toBe(false);
  });
});

describe("toSaveWorkPayload", () => {
  it("別名・タグを配列に、空の制作者を除外、固有項目を型変換", () => {
    const p = toSaveWorkPayload(
      work({
        category: "game",
        aliases: "A, B",
        tags: "RPG、名作",
        creators: [{ name: " 開発会社 ", role: "developer" }, { name: "", role: "publisher" }],
        details: { platforms: "Switch, PC", play_time: "40", players: "" },
      }),
    );
    expect(p.work.aliases).toEqual(["A", "B"]);
    expect(p.tags).toEqual(["RPG", "名作"]);
    expect(p.creators).toEqual([{ name: "開発会社", role: "developer" }]);
    expect(p.work.metadata).toEqual({ platforms: ["Switch", "PC"], play_time: 40 });
  });
  it("normalizeDetails と detailsToForm は往復できる", () => {
    const meta = normalizeDetails("novel", { pages: "100", publisher: "出版社" });
    expect(detailsToForm("novel", meta)).toEqual({ pages: "100", publisher: "出版社" });
  });
  it("isValidDate", () => {
    expect(isValidDate("2024-02-29")).toBe(true);
    expect(isValidDate("2023-02-29")).toBe(false);
    expect(isValidDate("2024/01/01")).toBe(false);
  });
});

const review = (over: Partial<ReviewFormValues> = {}): ReviewFormValues => ({
  overall_score: 8,
  scores: emptyAspectScores(),
  title: "",
  body: "面白かった",
  is_spoiler: false,
  tags: "",
  status: "published",
  ...over,
});

describe("reviewFormSchema", () => {
  it("公開時は総合評価が必須、下書きは未評価でも保存できる", () => {
    expect(reviewFormSchema.safeParse(review({ overall_score: null })).success).toBe(false);
    expect(reviewFormSchema.safeParse(review({ overall_score: null, status: "draft", body: "" })).success).toBe(true);
  });
  it("0 点は有効、範囲外・小数は無効", () => {
    expect(reviewFormSchema.safeParse(review({ overall_score: 0 })).success).toBe(true);
    expect(reviewFormSchema.safeParse(review({ overall_score: 11 })).success).toBe(false);
    expect(reviewFormSchema.safeParse(review({ overall_score: 7.5 })).success).toBe(false);
  });
  it("項目別評価は null（未評価）を許可し、送信時は除外する", () => {
    const v = review({ scores: { ...emptyAspectScores(), story: 9, sound: 0 } });
    expect(reviewFormSchema.safeParse(v).success).toBe(true);
    expect(toSaveReviewPayload(v).p_scores).toEqual({ story: 9, sound: 0 });
  });
  it("タグは 10 個まで", () => {
    expect(reviewFormSchema.safeParse(review({ tags: Array.from({ length: 11 }, (_, i) => `t${i}`).join(",") })).success).toBe(false);
  });
});

const lib = (over: Partial<LibraryFormValues> = {}): LibraryFormValues => ({
  status: "in_progress",
  started_at: "",
  completed_at: "",
  consumption_count: "",
  progress_percent: "",
  progress_current: "",
  progress_total: "",
  clear_status: "",
  personal_note: "",
  is_favorite: false,
  ...over,
});

describe("libraryFormSchema", () => {
  it("完了日は開始日以降", () => {
    expect(libraryFormSchema.safeParse(lib({ started_at: "2026-05-01", completed_at: "2026-04-01" })).success).toBe(false);
    expect(libraryFormSchema.safeParse(lib({ started_at: "2026-05-01", completed_at: "2026-05-01" })).success).toBe(true);
  });
  it("進捗は 0〜100% / 現在値は全体以下", () => {
    expect(libraryFormSchema.safeParse(lib({ progress_percent: "101" })).success).toBe(false);
    expect(libraryFormSchema.safeParse(lib({ progress_current: "13", progress_total: "12" })).success).toBe(false);
    expect(libraryFormSchema.safeParse(lib({ progress_current: "12", progress_total: "12" })).success).toBe(true);
  });
  it("toLibraryRow は空欄を null に変換する", () => {
    const row = toLibraryRow(lib({ progress_current: "3", clear_status: "cleared" }));
    expect(row.progress_current).toBe(3);
    expect(row.progress_total).toBeNull();
    expect(row.consumption_count).toBe(0);
    expect(row.progress_detail).toEqual({ clear_status: "cleared" });
  });
});

describe("auth / profile", () => {
  it("パスワード確認の一致", () => {
    const base = { email: "a@example.com", username: "user_1", display_name: "A", password: "password123" };
    expect(signupSchema.safeParse({ ...base, password_confirm: "password123" }).success).toBe(true);
    expect(signupSchema.safeParse({ ...base, password_confirm: "different" }).success).toBe(false);
  });
  it("ユーザー名の形式", () => {
    const base = { display_name: "A", bio: "", website: "", avatar_url: "", is_public: true };
    expect(profileFormSchema.safeParse({ ...base, username: "ok_name" }).success).toBe(true);
    expect(profileFormSchema.safeParse({ ...base, username: "ng-name" }).success).toBe(false);
    expect(profileFormSchema.safeParse({ ...base, username: "ok_name", website: "ftp://x" }).success).toBe(false);
  });
});
