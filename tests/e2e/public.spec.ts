import { expect, test } from "@playwright/test";
import { openWorkByTitle } from "./helpers";

test.describe("未ログインでの閲覧", () => {
  test("トップページの各セクションが表示される", async ({ page }) => {
    await page.goto("/");
    for (const name of ["急上昇の作品", "新着レビュー", "人気のレビュー", "人気の漫画", "新しく公開された作品", "総合ランキング", "高評価ランキング", "人気のタグ"]) {
      await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
    }
    await expect(page.getByRole("link", { name: "無料ではじめる" })).toBeVisible();
    // サンプルデータであることが明示される
    await expect(page.getByText("サンプル").first()).toBeVisible();
  });

  test("ヘッダー検索で作品を見つけて詳細を開ける", async ({ page }) => {
    await page.goto("/");
    const search = page.getByRole("searchbox", { name: "作品を検索" }).first();
    await search.fill("レゾナンス");
    await search.press("Enter");
    await expect(page).toHaveURL(/\/explore\?q=/);
    await expect(page.getByText("（「レゾナンス」の検索結果）")).toBeVisible();
    await page.getByRole("link", { name: /蒼穹のレゾナンス/ }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: /蒼穹のレゾナンス/ })).toBeVisible();
    await expect(page.getByText("作品情報", { exact: true })).toBeVisible();
  });

  test("カテゴリ・並び替えで絞り込める", async ({ page }) => {
    await page.goto("/explore");
    await page.getByRole("group", { name: "カテゴリ" }).getByRole("button", { name: "ゲーム" }).click();
    await expect(page).toHaveURL(/category=game/);
    await page.getByLabel("並び替え").selectOption("rating");
    await expect(page).toHaveURL(/sort=rating/);
  });

  test("ランキングの種類と算出方法が表示される", async ({ page }) => {
    await page.goto("/rankings");
    await expect(page.getByTestId("ranking-item").first()).toBeVisible();
    await expect(page.getByTestId("ranking-method")).toContainText("ベイズ平均");
    await page.getByRole("link", { name: "急上昇" }).click();
    await expect(page).toHaveURL(/kind=trending/);
    await page.goto("/rankings/yearly");
    await expect(page.getByRole("heading", { level: 1, name: "年間ベスト" })).toBeVisible();
  });

  test("ログインが必要なページはログイン画面へリダイレクトされる", async ({ page }) => {
    for (const path of ["/library", "/works/new", "/reviews/new", "/feed", "/admin"]) {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path).replace(/\//g, "%2F")}`));
    }
  });

  test("公開プロフィールは閲覧でき、非公開プロフィールは内容が隠される", async ({ page }) => {
    await page.goto("/users/aoi");
    await expect(page.getByRole("heading", { name: "葵" })).toBeVisible();
    await page.getByRole("link", { name: "ライブラリ", exact: true }).click();
    await expect(page).toHaveURL(/tab=library/);
    await page.goto("/users/hina");
    await expect(page.getByText("このプロフィールは非公開です")).toBeVisible();
  });

  test("原作とアニメ化が関連付けられ、続きの案内と評価の比較が表示される", async ({ page }) => {
    await openWorkByTitle(page, "星降る図書館の司書");
    const section = page.getByTestId("franchise-section");
    await expect(section.getByTestId("work-card").getByRole("link", { name: "星降る図書館の司書（TVアニメ）", exact: true })).toBeVisible();
    await expect(section.getByText("アニメ化", { exact: true })).toBeVisible();
    await expect(section.getByTestId("continuation-guide")).toContainText("原作1〜5巻に相当（全12話）");
    await expect(section.getByTestId("continuation-guide")).toContainText("続きは原作6巻から");

    await section.getByRole("link", { name: "関係図と評価の比較" }).click();
    const card = page.getByTestId("relation-card");
    await expect(card.getByText("「星降る図書館の司書（TVアニメ）」は「星降る図書館の司書」のアニメ化")).toBeVisible();
    await expect(card.getByRole("row", { name: /両方を評価/ })).toBeVisible();
    await expect(card.getByTestId("comparison-summary")).toContainText("両方を評価した");
    // 未ログインでは関連付けフォームは出ない
    await expect(page.getByTestId("relation-editor")).toHaveCount(0);

    // アニメ側から見ると「原作」
    await openWorkByTitle(page, "星降る図書館の司書（TVアニメ）");
    await expect(page.getByTestId("franchise-section").getByText("原作", { exact: true })).toBeVisible();
    await expect(page.getByTestId("continuation-guide")).toContainText("続きは原作6巻から");
  });

  test("未ログインでは時点付きレビューも本文を表示し、時点のバッジを付ける", async ({ page }) => {
    await openWorkByTitle(page, "星降る図書館の司書（TVアニメ）");
    await expect(page.getByTestId("progress-badge").filter({ hasText: "4話時点の感想" })).toBeVisible();
    await expect(page.getByTestId("progress-hidden")).toHaveCount(0);
  });

  test("旧 URL はリダイレクトされる", async ({ page }) => {
    await page.goto("/works");
    await expect(page).toHaveURL("/explore");
    await page.goto("/stats");
    await expect(page).toHaveURL("/statistics");
  });
});

test.describe("検索エンジン・PWA 向けファイル", () => {
  test("robots.txt・manifest・サイトマップ（公開コンテンツのみ）", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /api/");
    expect(robots).toMatch(/Sitemap: .+\/sitemap\.xml/);

    const manifest = await (await request.get("/manifest.webmanifest")).json();
    expect(manifest.name).toBe("Review Archive");
    expect(manifest.icons.length).toBeGreaterThan(0);
    expect((await request.get(manifest.icons[0].src)).ok()).toBe(true);

    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/works/");
    expect(sitemap).toContain("/users/aoi");
    expect(sitemap).not.toContain("/users/hina"); // 非公開プロフィール
  });

  test("未ログインではデータのダウンロードはできない", async ({ request }) => {
    expect((await request.get("/api/me/export?format=json")).status()).toBe(401);
  });
});
