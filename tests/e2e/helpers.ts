import { expect, type Page } from "@playwright/test";

export async function login(page: Page, email: string, password = "password123") {
  await page.goto("/login");
  await page.getByLabel("メールアドレス").fill(email);
  await page.getByLabel("パスワード").fill(password);
  await page.getByRole("button", { name: "ログイン" }).click();
  await expect(page).toHaveURL("/");
}

export async function logout(page: Page) {
  await page.getByRole("button", { name: "ユーザーメニュー" }).click();
  await page.getByRole("menuitem", { name: "ログアウト" }).click();
  await expect(page.locator("header").getByRole("link", { name: "ログイン" })).toBeVisible();
}

export function uniqueSuffix() {
  return `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}

/** タイトル検索から作品ページを開き、作品 ID を返す */
export async function openWorkByTitle(page: Page, title: string) {
  await page.goto(`/explore?q=${encodeURIComponent(title)}`);
  await page.getByTestId("work-card").getByRole("link", { name: title, exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  return new URL(page.url()).pathname.split("/").pop()!;
}
