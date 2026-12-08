import { expect, test } from "@playwright/test";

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
