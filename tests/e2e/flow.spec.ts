import { expect, test } from "@playwright/test";
import { login, logout, uniqueSuffix } from "./helpers";

test.describe.configure({ mode: "serial" });

test("新規登録 → 作品登録 → レビュー → ライブラリ → 統計 → 編集・削除", async ({ page }) => {
  const id = uniqueSuffix();
  const username = `e2e_${id}`.slice(0, 20);
  const title = `E2Eテスト作品 ${id}`;

  // --- 新規登録（ローカルではメール確認なしで即ログイン） ---
  await page.goto("/signup");
  await page.getByLabel("メールアドレス").fill(`${username}@example.com`);
  await page.getByLabel("ユーザー名").fill(username);
  await page.getByLabel("表示名").fill("E2E ユーザー");
  await page.locator("#password").fill("password123");
  await page.getByLabel("パスワード（確認）").fill("password123");
  await page.getByRole("button", { name: "アカウントを作成" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("button", { name: "ユーザーメニュー" })).toBeVisible();

  // --- 作品登録（映画: ジャンル固有項目あり） ---
  await page.goto("/works/new");
  await page.getByLabel("ジャンル").selectOption("movie");
  await page.getByLabel("タイトル（正式名称）").fill(title);
  await page.getByLabel("別名").fill("E2E Movie");
  await page.getByLabel("公開日・発売日").fill("2025-05-01");
  await page.getByLabel("タグ").fill("E2E, SF");
  await page.getByLabel("あらすじ").fill("E2E テストで登録した作品です。");
  await page.getByLabel("制作者名").first().fill("E2E監督");
  await page.getByLabel("上映時間（分）").fill("abc");
  await page.getByRole("button", { name: "登録する" }).click();
  await expect(page.getByText("0〜1000 の整数で入力してください")).toBeVisible();
  await page.getByLabel("上映時間（分）").fill("123");
  await page.getByLabel("出演者").fill("俳優A, 俳優B");
  await page.getByRole("button", { name: "登録する" }).click();

  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page.getByText("123 分")).toBeVisible();
  await expect(page.getByText("俳優A、俳優B")).toBeVisible();
  await expect(page.getByRole("link", { name: "E2E監督" })).toBeVisible();
  const workUrl = page.url();

  // --- ライブラリに「気になる」で追加 ---
  await page.getByRole("button", { name: "ライブラリに追加" }).click();
  await page.getByRole("menuitem", { name: "気になる" }).click();
  await expect(page.getByRole("button", { name: "気になる" })).toBeVisible();

  // --- レビュー投稿 ---
  await page.getByRole("link", { name: "レビューを書く" }).first().click();
  await expect(page.getByRole("heading", { name: "レビューを書く" })).toBeVisible();
  await page.getByRole("button", { name: "投稿する" }).click();
  await expect(page.getByText("評価を選択してください")).toBeVisible();
  await page.getByRole("button", { name: "4 点", exact: true }).click(); // ★4.0 = 8/10
  await page.getByLabel("見出し").fill("E2E の見出し");
  await page.getByLabel("感想").fill("E2E テストのレビュー本文です。");
  await page.getByRole("button", { name: "投稿する" }).click();

  await expect(page).toHaveURL(workUrl);
  const card = page.getByTestId("review-card").filter({ hasText: "E2E の見出し" });
  await expect(card).toBeVisible();
  await expect(card.getByText("4.0")).toBeVisible();
  // 集計値が反映される
  await expect(page.getByText("4.0", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "レビューを編集" }).or(page.getByRole("link", { name: "レビューを編集" }))).toBeVisible();

  // --- ライブラリ: ステータス変更・進捗編集 ---
  await page.getByRole("button", { name: "気になる" }).click();
  await page.getByRole("menuitem", { name: "視聴・読書・プレイ中" }).click();
  await expect(page.getByRole("button", { name: "視聴・読書・プレイ中" })).toBeVisible();
  await page.getByRole("button", { name: "進捗・日付・メモを編集" }).click();
  await page.getByLabel("メモ（非公開ではありません）").fill("E2E メモ");
  await page.getByLabel("お気に入りに登録").check();
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page.getByText("ライブラリを更新しました")).toBeVisible();
  await expect(page.getByRole("button", { name: "お気に入りを解除" })).toBeVisible();

  await page.goto("/library?status=favorites");
  await expect(page.getByRole("link", { name: title }).first()).toBeVisible();

  // --- 統計ページ ---
  await page.goto("/stats");
  await expect(page.getByRole("heading", { name: "統計・分析" })).toBeVisible();
  await expect(page.getByText("月別の活動")).toBeVisible();

  // --- レビュー編集 ---
  await page.goto(workUrl);
  await page.getByRole("link", { name: "レビューを編集" }).click();
  await expect(page.getByLabel("見出し")).toHaveValue("E2E の見出し");
  await page.getByLabel("見出し").fill("E2E の見出し（編集後）");
  await page.getByLabel("ネタバレを含む（本文が伏せて表示されます）").check();
  await page.getByRole("button", { name: "更新する" }).click();
  await expect(page.getByText("E2E の見出し（編集後）")).toBeVisible();
  await expect(page.getByText("ネタバレを含むレビューです。クリックして表示")).toBeVisible();

  // --- 作品の編集 ---
  await page.locator(`a[href="${new URL(workUrl).pathname}/edit"]`).click();
  await expect(page.getByLabel("上映時間（分）")).toHaveValue("123");
  await page.getByLabel("上映時間（分）").fill("130");
  await page.getByRole("button", { name: "更新する" }).click();
  await expect(page.getByText("130 分")).toBeVisible();

  // --- レビュー削除 → 作品削除 ---
  await page.getByTestId("review-card").getByRole("button", { name: "削除" }).click();
  await page.getByRole("button", { name: "削除する" }).click();
  await expect(page.getByText("まだレビューがありません")).toBeVisible();

  await page.getByRole("button", { name: "削除" }).last().click();
  await page.getByRole("button", { name: "削除する" }).click();
  await expect(page).toHaveURL(/\/works$/);
  await page.goto(workUrl);
  await expect(page.getByText("ページが見つかりません")).toBeVisible();

  await logout(page);
});

test("いいね・コメント・フォローで通知が届く", async ({ page }) => {
  const comment = `E2E コメント ${uniqueSuffix()}`;

  // ren が demo のレビューにいいね・コメントし、demo をフォロー（済みなら一旦解除）
  await login(page, "ren@example.com");
  await page.goto("/users/demo");
  const firstReview = page.getByTestId("review-card").first();
  const likeButton = firstReview.getByRole("button", { name: /いいね/ });
  if ((await likeButton.getAttribute("aria-pressed")) === "true") {
    await likeButton.click();
    await expect(likeButton).toHaveAttribute("aria-pressed", "false");
  }
  await likeButton.click();
  await expect(likeButton).toHaveAttribute("aria-pressed", "true");

  await firstReview.getByRole("link", { name: /コメント/ }).click();
  await page.getByLabel("コメント", { exact: true }).fill(comment);
  await page.getByRole("button", { name: "コメントする" }).click();
  await expect(page.getByTestId("comment").filter({ hasText: comment })).toBeVisible();

  await page.goto("/users/demo");
  const follow = page.getByRole("button", { name: /フォロー/ });
  if ((await follow.getAttribute("aria-pressed")) === "true") {
    await follow.click();
    await expect(follow).toHaveAttribute("aria-pressed", "false");
  }
  await follow.click();
  await expect(page.getByRole("button", { name: "フォロー中" })).toBeVisible();
  await logout(page);

  // demo で通知を確認
  await login(page, "demo@example.com");
  await expect(page.getByRole("link", { name: /通知（未読 \d+ 件）/ })).toBeVisible();
  await page.getByRole("link", { name: /通知/ }).click();
  const notifications = page.getByTestId("notification");
  await expect(notifications.filter({ hasText: "蓮 さんにフォローされました" }).first()).toBeVisible();
  await expect(notifications.filter({ hasText: "蓮 さんが" }).filter({ hasText: "いいねしました" }).first()).toBeVisible();
  await expect(notifications.filter({ hasText: comment })).toBeVisible();
  // 開くと既読になる
  await expect(page.getByRole("link", { name: "通知", exact: true })).toBeVisible();

  // コメントの削除（レビュー投稿者として）
  await notifications.filter({ hasText: comment }).click();
  const commentItem = page.getByTestId("comment").filter({ hasText: comment });
  page.once("dialog", (d) => d.accept());
  await commentItem.getByRole("button", { name: "コメントを削除" }).click();
  await expect(commentItem).toHaveCount(0);
});

test("設定でプロフィールを更新できる", async ({ page }) => {
  await login(page, "kaito@example.com");
  await page.goto("/settings");
  const bio = `E2E で更新した自己紹介 ${uniqueSuffix()}`;
  await page.getByLabel("自己紹介").fill(bio);
  await page.getByRole("button", { name: "保存する" }).click();
  await expect(page.getByText("プロフィールを更新しました")).toBeVisible();
  await page.goto("/profile");
  await expect(page).toHaveURL("/users/kaito");
  await expect(page.getByText(bio)).toBeVisible();
});
