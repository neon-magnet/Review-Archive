import { expect, test } from "@playwright/test";

test("モバイルではボトムナビゲーションで移動できる", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "モバイルナビゲーション" });
  await expect(nav).toBeVisible();
  await expect(page.getByRole("navigation", { name: "メインナビゲーション" })).toBeHidden();
  await nav.getByRole("link", { name: "ランキング" }).click();
  await expect(page).toHaveURL("/rankings");
  await expect(nav.getByRole("link", { name: "ランキング" })).toHaveAttribute("aria-current", "page");
});

test("モバイルの検索ダイアログから検索できる", async ({ page }) => {
  await page.goto("/");
  await page.locator("header").getByRole("button", { name: "検索" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("searchbox").fill("探偵");
  await dialog.getByRole("searchbox").press("Enter");
  await expect(page).toHaveURL(/\/explore\?q=/);
  await expect(page.getByText("（「探偵」の検索結果）")).toBeVisible();
});
