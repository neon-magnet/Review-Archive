import { expect, test } from "@playwright/test";

test.describe("未ログインでの閲覧", () => {
  test("ホームに作品・レビュー・ランキングが表示される", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "注目の作品" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "最新のレビュー" })).toBeVisible();
    await expect(page.getByText("総合ランキング")).toBeVisible();
    await expect(page.getByRole("link", { name: "新規登録" })).toBeVisible();
  });

  test("ヘッダー検索で作品を見つけて詳細を開ける", async ({ page }) => {
    await page.goto("/");
    const search = page.getByRole("searchbox", { name: "作品を検索" });
    await search.fill("レゾナンス");
    await search.press("Enter");
    await expect(page).toHaveURL(/\/works\?q=/);
    await expect(page.getByText(/「レゾナンス」の検索結果 2 件/)).toBeVisible();
    await page.getByRole("link", { name: "蒼穹のレゾナンス", exact: true }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: "蒼穹のレゾナンス" })).toBeVisible();
    await expect(page.getByText("作品情報")).toBeVisible();
    await expect(page.getByText("話数")).toBeVisible();
  });

  test("制作者名でも検索できる", async ({ page }) => {
    await page.goto("/works?q=" + encodeURIComponent("宮下ケイ"));
    await expect(page.getByText(/検索結果 3 件/)).toBeVisible();
  });

  test("ジャンル・並び替えで絞り込める", async ({ page }) => {
    await page.goto("/works");
    await page.getByRole("tab", { name: "ゲーム" }).click();
    await expect(page).toHaveURL(/type=game/);
    await expect(page.getByText("5 件の作品")).toBeVisible();
    await page.getByLabel("並び替え").selectOption("rating");
    await expect(page).toHaveURL(/sort=rating/);
  });

  test("ランキングが表示される", async ({ page }) => {
    await page.goto("/rankings");
    await expect(page.getByTestId("ranking-item").first()).toBeVisible();
    await page.getByRole("link", { name: "話題" }).click();
    await expect(page).toHaveURL(/sort=popular/);
    await expect(page.getByTestId("ranking-item").first()).toBeVisible();
  });

  test("ログインが必要なページはログイン画面へリダイレクトされる", async ({ page }) => {
    await page.goto("/library");
    await expect(page).toHaveURL(/\/login\?next=%2Flibrary/);
    await page.goto("/works/new");
    await expect(page).toHaveURL(/\/login\?next=%2Fworks%2Fnew/);
  });

  test("ユーザープロフィールを閲覧できる", async ({ page }) => {
    await page.goto("/users/aoi");
    await expect(page.getByRole("heading", { name: "葵" })).toBeVisible();
    await page.getByRole("link", { name: "ライブラリ", exact: true }).click();
    await expect(page).toHaveURL(/tab=library/);
  });
});
