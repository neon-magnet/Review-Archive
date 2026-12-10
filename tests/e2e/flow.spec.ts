import { expect, test } from "@playwright/test";
import { login, logout, openWorkByTitle, uniqueSuffix } from "./helpers";

test.describe.configure({ mode: "serial" });

test("新規登録 → 作品登録 → レビュー（確認画面）→ ライブラリ → 統計 → 編集・削除", async ({ page }) => {
  const id = uniqueSuffix();
  const username = `e2e_${id}`.slice(0, 20);
  const title = `E2Eテスト作品 ${id}`;

  // --- 新規登録（ローカルではメール確認なしで即ログイン） ---
  await page.goto("/register");
  await page.getByLabel("メールアドレス").fill(`${username}@example.com`);
  await page.getByLabel("ユーザー名").fill(username);
  await page.getByLabel("表示名").fill("E2E ユーザー");
  await page.locator("#password").fill("password123");
  await page.getByLabel("パスワード（確認）").fill("password123");
  await page.getByRole("button", { name: "アカウントを作成" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("button", { name: "ユーザーメニュー" })).toBeVisible();

  // --- 作品を手動登録（映画: カテゴリ固有項目のバリデーション） ---
  await page.goto("/works/new");
  await page.getByRole("tab", { name: "手動で登録する" }).click();
  await page.getByLabel("カテゴリ").selectOption("movie");
  await page.getByLabel("タイトル（正式名称）").fill(title);
  await page.getByLabel("別名").fill("E2E Movie");
  await page.getByLabel("公開日・発売日").fill("2025-05-01");
  await page.getByLabel("タグ").fill("E2E, SF");
  await page.getByLabel("あらすじ・説明").fill("E2E テストで登録した作品です。");
  await page.getByLabel("制作者名").first().fill("E2E監督");
  await page.getByLabel("上映時間（分）").fill("abc");
  await page.getByRole("button", { name: "登録する" }).click();
  await expect(page.getByText("0〜1000 の整数で入力してください")).toBeVisible();
  await page.getByLabel("上映時間（分）").fill("123");
  await page.getByLabel("出演者").fill("俳優A, 俳優B");
  await page.getByRole("button", { name: "登録する" }).click();

  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page.getByText("123 分")).toBeVisible();
  const workUrl = page.url();
  const workPath = new URL(workUrl).pathname;

  // --- ライブラリに追加 ---
  await page.getByTestId("library-control").getByRole("button", { name: "ライブラリに追加" }).click();
  await page.getByRole("menuitem", { name: "未視聴" }).click();
  await expect(page.getByTestId("library-control").getByRole("button", { name: /未視聴/ })).toBeVisible();

  // --- レビュー: 未評価では確認画面へ進めない → 評価して確認 → 投稿 ---
  await page.getByRole("link", { name: "レビューを書く" }).first().click();
  await expect(page.getByRole("heading", { name: "レビューを書く" })).toBeVisible();
  await page.getByRole("button", { name: "確認画面へ" }).click();
  await expect(page.getByText("総合評価を選択してください")).toBeVisible();
  await page.getByRole("radiogroup", { name: "総合評価" }).getByRole("radio", { name: /^8点/ }).click();
  await page.getByLabel("タイトル", { exact: true }).fill("E2E の見出し");
  await page.locator("#body").fill("E2E テストの **レビュー** 本文です。||結末||");
  await page.getByRole("button", { name: "確認画面へ" }).click();
  await expect(page.getByTestId("review-confirm")).toBeVisible();
  await page.getByRole("button", { name: "投稿する" }).click();

  await expect(page).toHaveURL(/\/reviews\/[0-9a-f-]+$/);
  const detail = page.getByTestId("review-detail");
  await expect(detail.getByRole("heading", { name: "E2E の見出し" })).toBeVisible();
  const reviewUrl = page.url();

  // 既にライブラリに登録済みの場合、ユーザーが選んだステータスは維持される
  await page.goto(workUrl);
  await expect(page.getByTestId("library-control").getByRole("button", { name: /未視聴/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "レビューを編集" })).toBeVisible();

  // --- ライブラリ: 進捗・メモ・お気に入り ---
  await page.getByRole("button", { name: "進捗・日付・メモを編集" }).click();
  await page.getByLabel("メモ（自分だけに表示）").fill("E2E メモ");
  await page.getByRole("checkbox", { name: "お気に入り" }).check();
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page.getByText("ライブラリを更新しました")).toBeVisible();
  await expect(page.getByRole("button", { name: "お気に入りを解除" })).toBeVisible();

  await page.goto("/library?status=favorites");
  await expect(page.getByRole("link", { name: title }).first()).toBeVisible();
  await page.goto("/library?view=list");
  await expect(page.getByTestId("library-list").getByRole("link", { name: title }).first()).toBeVisible();

  // --- 統計 ---
  await page.goto("/statistics");
  await expect(page.getByRole("heading", { level: 1, name: "統計" })).toBeVisible();
  await expect(page.getByTestId("statistics")).toContainText("月別のレビュー数・完了数");

  // --- レビュー編集（ネタバレ設定） ---
  await page.goto(`${reviewUrl}/edit`);
  await expect(page.getByLabel("タイトル", { exact: true })).toHaveValue("E2E の見出し");
  await expect(page.getByRole("button", { name: "下書き保存" })).toHaveCount(0);
  await page.getByLabel("タイトル", { exact: true }).fill("E2E の見出し（編集後）");
  await page.getByLabel("ネタバレを含む").check();
  await page.getByRole("button", { name: "確認画面へ" }).click();
  await page.getByRole("button", { name: "更新して公開する" }).click();
  await expect(page.getByRole("heading", { name: "E2E の見出し（編集後）" })).toBeVisible();

  // 他のユーザーからはネタバレが伏せて表示される
  await logout(page);
  await page.goto(reviewUrl);
  await expect(page.getByTestId("spoiler-gate")).toBeVisible();

  // --- 作品の編集・削除（登録者として） ---
  await login(page, `${username}@example.com`);
  await page.goto(`${workPath}/edit`);
  await expect(page.getByLabel("上映時間（分）")).toHaveValue("123");
  await page.getByLabel("上映時間（分）").fill("130");
  await page.getByRole("button", { name: "更新する" }).click();
  await expect(page.getByText("130 分")).toBeVisible();

  // --- 編集履歴に変更前後の値が残る ---
  await page.getByRole("link", { name: "編集履歴" }).click();
  const history = page.getByTestId("work-history");
  await expect(history.getByRole("listitem").first()).toContainText("編集");
  const changed = history.getByRole("listitem").first().getByRole("row", { name: /上映時間/ });
  await expect(changed).toContainText("123");
  await expect(changed).toContainText("130");
  await expect(history.getByRole("listitem").last()).toContainText("登録");

  // --- 登録時の版に戻す ---
  await history.getByRole("listitem").last().getByRole("button", { name: "この版に戻す" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "戻す" }).click();
  await expect(history.getByRole("listitem").first()).toContainText("差し戻し");
  await page.goto(workUrl);
  await expect(page.getByText("123 分")).toBeVisible();

  await page.goto(reviewUrl);
  await page.getByRole("button", { name: "削除" }).click();
  await page.getByRole("button", { name: "削除する" }).click();
  await expect(page).toHaveURL(workUrl);

  await page.getByRole("button", { name: "削除" }).last().click();
  await page.getByRole("button", { name: "削除する" }).click();
  await expect(page).toHaveURL(/\/explore/);
  await page.goto(workUrl);
  await expect(page.getByText("ページが見つかりません")).toBeVisible();

  // --- アカウント削除（ユーザー名の確認入力が必要） ---
  await page.goto("/settings");
  await page.getByRole("button", { name: "アカウントを削除" }).click();
  const confirmButton = page.getByRole("button", { name: "完全に削除する" });
  await page.getByLabel(/確認のためユーザー名/).fill("wrong_name");
  await expect(confirmButton).toBeDisabled();
  await page.getByLabel(/確認のためユーザー名/).fill(username);
  await confirmButton.click();
  await expect(page).toHaveURL("/account-deleted");
  await expect(page.locator("header").getByRole("link", { name: "ログイン" })).toBeVisible();
  await page.goto(`/users/${username}`);
  await expect(page.getByText("ページが見つかりません")).toBeVisible();
  await page.goto("/login");
  await page.getByLabel("メールアドレス").fill(`${username}@example.com`);
  await page.getByLabel("パスワード").fill("password123");
  await page.getByRole("button", { name: "ログイン" }).click();
  await expect(page.getByText("メールアドレスまたはパスワードが正しくありません")).toBeVisible();
});

test("いいね・コメント・フォローで通知が届き、既読にできる", async ({ page }) => {
  const comment = `E2E コメント ${uniqueSuffix()}`;

  await login(page, "ren@example.com");
  await page.goto("/users/demo?tab=reviews");
  const href = await page.getByTestId("review-card").first().locator('a[href^="/reviews/"]').first().getAttribute("href");
  await page.goto(href!.replace(/#.*$/, ""));
  await expect(page.getByTestId("review-detail")).toBeVisible();
  const like = page.getByTestId("review-detail").getByRole("button", { name: /いいね/ });
  if ((await like.getAttribute("aria-pressed")) === "true") {
    await like.click();
    await expect(like).toHaveAttribute("aria-pressed", "false");
  }
  await like.click();
  await expect(like).toHaveAttribute("aria-pressed", "true");

  await page.getByLabel("コメント", { exact: true }).fill(comment);
  await page.getByRole("button", { name: "コメントする" }).click();
  await expect(page.getByTestId("comment").filter({ hasText: comment })).toBeVisible();

  await page.goto("/users/demo");
  const follow = page.getByRole("button", { name: /フォロー/ }).first();
  if ((await follow.getAttribute("aria-pressed")) === "true") {
    await follow.click();
    await expect(follow).toHaveAttribute("aria-pressed", "false");
  }
  await follow.click();
  await expect(page.getByRole("button", { name: "フォロー中" })).toBeVisible();
  await logout(page);

  await login(page, "demo@example.com");
  const notifications = page.getByTestId("notification");
  // 同じ相手からの同種の通知は 1 日に 1 件にまとめられるため、フォローは一覧全体で確認する
  await page.goto("/notifications");
  await expect(notifications.filter({ hasText: "蓮 さんにフォローされました" }).first()).toBeVisible();
  await page.goto("/notifications?filter=unread");
  await expect(notifications.filter({ hasText: comment })).toBeVisible();
  await page.getByRole("button", { name: "すべて既読にする" }).click();
  await expect(page.getByText("未読の通知はありません")).toBeVisible();

  // レビュー投稿者としてコメントを削除
  await page.goto("/notifications");
  await notifications.filter({ hasText: comment }).getByRole("link").click();
  const item = page.getByTestId("comment").filter({ hasText: comment });
  page.once("dialog", (d) => void d.accept());
  await item.getByRole("button", { name: "コメントを削除" }).click();
  await expect(item).toHaveCount(0);
});

test("プロフィールを非公開にすると他のユーザーから内容が見えない", async ({ page, browser }) => {
  await login(page, "kaito@example.com");
  await page.goto("/settings");
  const bio = `E2E 自己紹介 ${uniqueSuffix()}`;
  await page.getByLabel("自己紹介").fill(bio);
  await page.getByLabel("プロフィールを公開する").click();
  await page.getByRole("button", { name: "保存する" }).click();
  await expect(page.getByText("プロフィールを更新しました")).toBeVisible();

  const other = await browser.newPage();
  await other.goto("/users/kaito");
  await expect(other.getByText("このプロフィールは非公開です")).toBeVisible();
  await expect(other.getByText(bio)).toHaveCount(0);

  // 本人には表示される → 公開に戻す
  await page.goto("/users/kaito");
  await expect(page.getByText(bio)).toBeVisible();
  await page.goto("/settings");
  await page.getByLabel("プロフィールを公開する").click();
  await page.getByRole("button", { name: "保存する" }).click();
  await expect(page.getByText("プロフィールを更新しました")).toBeVisible();
  await other.reload();
  await expect(other.getByText(bio)).toBeVisible();
  await other.close();
});

test("管理画面は管理者のみ利用できる", async ({ page }) => {
  await login(page, "ren@example.com");
  await page.goto("/admin");
  await expect(page).toHaveURL("/");
  await logout(page);
  await login(page, "demo@example.com");
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "利用状況" })).toBeVisible();
  await page.goto("/admin/users");
  await expect(page.getByRole("link", { name: "蓮" })).toBeVisible();
});

test("通知はリロードせずにリアルタイムで届く", async ({ page, browser }) => {
  await login(page, "demo@example.com");
  await page.goto("/library");
  const bell = page.locator("header").getByRole("link", { name: /^通知/ });
  await expect(bell).toHaveAttribute("data-live", "true");
  // 既存の未読を既読にしてから始める
  await page.goto("/notifications");
  const markAll = page.getByRole("button", { name: "すべて既読にする" });
  if (await markAll.isEnabled()) await markAll.click();
  await page.goto("/library");
  await expect(bell).toHaveAttribute("aria-label", "通知");
  await expect(bell).toHaveAttribute("data-live", "true");

  const other = await browser.newPage();
  await login(other, "ren@example.com");
  await other.goto("/users/demo?tab=reviews");
  const href = await other.getByTestId("review-card").first().locator('a[href^="/reviews/"]').first().getAttribute("href");
  await other.goto(href!.replace(/#.*$/, ""));
  const comment = `リアルタイム ${uniqueSuffix()}`;
  await other.getByLabel("コメント", { exact: true }).fill(comment);
  await other.getByRole("button", { name: "コメントする" }).click();
  await expect(other.getByTestId("comment").filter({ hasText: comment })).toBeVisible();
  await other.close();

  // リロードしていないページの未読バッジとトーストが更新される
  await expect(bell).toHaveAttribute("aria-label", /未読 1 件/, { timeout: 10_000 });
  await expect(page.getByText("あなたのレビューにコメントがつきました")).toBeVisible();
});

test("管理者は重複作品を統合でき、旧 URL は統合先へ転送される", async ({ page }) => {
  const id = uniqueSuffix();
  await login(page, "demo@example.com");
  const ids: string[] = [];
  for (const title of [`統合先テスト ${id}`, `統合元テスト ${id}`]) {
    await page.goto("/works/new");
    await page.getByRole("tab", { name: "手動で登録する" }).click();
    await page.getByLabel("カテゴリ").selectOption("novel");
    await page.getByLabel("タイトル（正式名称）").fill(title);
    await page.getByRole("button", { name: "登録する" }).click();
    // 似たタイトルの警告が出た場合はそのまま登録する
    const force = page.getByRole("button", { name: /このまま登録/ });
    if (await force.isVisible().catch(() => false)) await force.click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    ids.push(new URL(page.url()).pathname.split("/").pop()!);
  }
  const [targetId, sourceId] = ids;

  await page.goto("/admin/works");
  await page.getByLabel("統合元（削除される作品）").fill(`http://localhost:3000/works/${sourceId}`);
  await page.getByLabel("統合先（残す作品）").fill(targetId);
  await page.getByRole("button", { name: "確認する" }).click();
  const preview = page.getByRole("region", { name: "統合の確認" });
  await expect(preview).toContainText(`統合元テスト ${id}`);
  await preview.getByRole("button", { name: "統合する" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "統合する" }).click();
  await expect(page).toHaveURL(`/works/${targetId}`);
  await expect(page.getByText(`統合元テスト ${id}`).first()).toBeVisible(); // 別名として残る

  await page.goto(`/works/${sourceId}`);
  await expect(page).toHaveURL(`/works/${targetId}`);
  await page.goto(`/works/${targetId}/history`);
  await expect(page.getByTestId("work-history").getByRole("listitem").first()).toContainText(`「統合元テスト ${id}」を統合`);

  // 後片付け
  await page.goto(`/works/${targetId}`);
  await page.getByRole("button", { name: "削除" }).last().click();
  await page.getByRole("button", { name: "削除する" }).click();
  await expect(page).toHaveURL(/\/explore/);
});

test("検索はひらがな・半角カナの表記ゆれを吸収する", async ({ page }) => {
  await page.goto("/explore?q=" + encodeURIComponent("ろーぐ"));
  await expect(page.getByRole("link", { name: /ネオン・ローグ/ }).first()).toBeVisible();
  await page.goto("/explore?q=" + encodeURIComponent("ﾈｵﾝ"));
  await expect(page.getByRole("link", { name: /ネオン・ローグ/ }).first()).toBeVisible();
  await expect(page.getByLabel("並び替え")).toHaveValue("relevance");
});

test("自分のデータを JSON・CSV でダウンロードできる", async ({ page }) => {
  await login(page, "aoi@example.com");
  await page.goto("/settings");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "ライブラリ（CSV）" }).click();
  expect((await download).suggestedFilename()).toMatch(/^review-archive-aoi-\d{4}-\d{2}-\d{2}-library\.csv$/);

  const json = await (await page.request.get("/api/me/export?format=json")).json();
  expect(json.account.username).toBe("aoi");
  expect(json.account.email).toBe("aoi@example.com");
  expect(json.reviews.length).toBeGreaterThan(0);
  expect(json.library.length).toBeGreaterThan(0);
  expect(json.reviews).toHaveLength(14); // seed の aoi の公開レビュー数（下書き・非公開があればそれも含む）
  expect(json.reviews.every((r: { work: { id: string } | null }) => r.work?.id)).toBe(true);

  const csv = await (await page.request.get("/api/me/export?format=csv&type=reviews")).text();
  expect(csv.startsWith("\uFEFF作品,カテゴリ,総合評価")).toBe(true);
  expect((await page.request.get("/api/me/export?format=xml")).status()).toBe(400);
});

test("視聴途中のユーザーには、自分の進捗より先の時点のレビューが伏せて表示される", async ({ page }) => {
  // シード: kaito は TVアニメを 3 話まで視聴中、yuki は 4 話時点の感想を公開している
  await login(page, "kaito@example.com");
  const workId = await openWorkByTitle(page, "星降る図書館の司書（TVアニメ）");
  const card = page.getByTestId("review-card").filter({ has: page.getByTestId("progress-badge").filter({ hasText: "4話時点の感想" }) });
  await expect(card.getByTestId("progress-hidden")).toContainText("あなたの進捗（3話）より先の内容（4話時点）を含むため伏せています");

  await card.getByRole("link", { name: "レビューを開く" }).click();
  const gate = page.getByTestId("spoiler-gate");
  await expect(gate).toContainText("あなたの進捗（3話）より先の内容（4話時点）を含むため伏せています");
  await gate.getByRole("button", { name: "ネタバレを表示する" }).click();
  await expect(page.getByTestId("spoiler-gate")).toHaveCount(0);

  // レビューを書くときは、ライブラリの進捗が「何話時点の感想か」の初期値になる
  await page.goto(`/reviews/new?work=${workId}`);
  await expect(page.getByLabel("何話時点の感想か（任意）")).toHaveValue("3");
  // 映画（進捗の単位がないカテゴリ）には入力欄を出さない
  await openWorkByTitle(page, "雨音のワルツ");
  const movieId = new URL(page.url()).pathname.split("/").pop()!;
  await page.goto(`/reviews/new?work=${movieId}`);
  await expect(page.getByText("総合評価").first()).toBeVisible();
  await expect(page.getByLabel(/時点の感想か/)).toHaveCount(0);
});

test("作品の登録者（管理者）は作品を関連付け・解除できる", async ({ page }) => {
  await login(page, "demo@example.com");
  const workId = await openWorkByTitle(page, "ゼロ・フロンティア");
  await page.goto(`/works/${workId}/franchise`);
  await expect(page.getByText("関連付けられた作品はまだありません")).toBeVisible();

  const editor = page.getByTestId("relation-editor");
  await editor.getByLabel("関連付ける作品").fill("ネオン・ローグ");
  await editor.getByRole("button", { name: "検索" }).click();
  await editor.getByRole("button", { name: /ネオン・ローグ/ }).click();
  await editor.getByLabel("関係").selectOption("adaptation");
  await editor.getByLabel("向き").selectOption("other_is");
  await expect(editor.getByTestId("relation-preview")).toHaveText("「ネオン・ローグ」は「ゼロ・フロンティア」のメディア化");
  await editor.getByRole("button", { name: "関連付ける" }).click();
  await expect(page.getByText("「ネオン・ローグ」は「ゼロ・フロンティア」のゲーム化")).toBeVisible();

  // 作品ページのシリーズ欄に「ゲーム化」として表示される
  await page.goto(`/works/${workId}`);
  const section = page.getByTestId("franchise-section");
  await expect(section.getByTestId("work-card").getByRole("link", { name: "ネオン・ローグ", exact: true })).toBeVisible();
  await expect(section.getByText("ゲーム化", { exact: true })).toBeVisible();

  // 解除すると元に戻る
  await page.goto(`/works/${workId}/franchise`);
  await page.getByTestId("relation-card").getByRole("button", { name: "関連付けを解除" }).click();
  await expect(page.getByText("関連付けられた作品はまだありません")).toBeVisible();
});
