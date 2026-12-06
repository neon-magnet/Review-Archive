# Review Archive

> 好きな作品を記録する。評価する。誰かの感想に出会う。

漫画・アニメ・映画・ゲーム・小説を対象とした、作品データベース・レビュー SNS・個人ライブラリ・ランキング・統計分析を統合したレビューコミュニティ Web アプリです。カテゴリは DB の行を追加することで増やせます（後述）。

## 実装済みの機能

| 領域 | 機能 |
| --- | --- |
| 作品データベース | 作品の登録・編集・削除、原題・別名、カバー画像（URL / Storage アップロード）、あらすじ、制作者（役割付き）、公開日、完結状態、ジャンル（18 種）、タグ、**カテゴリ固有情報**（漫画: 出版社・掲載誌・巻数・連載状態 / アニメ: 話数・放送シーズン・放送期間 / 映画: 上映時間・製作国・出演者 / ゲーム: プラットフォーム・プレイ人数・クリア目安時間 / 小説: 出版社・ページ数・シリーズ・ISBN）。新規登録時に似たタイトルの作品を警告 |
| 外部 API 連携 | TMDB（映画）・AniList（アニメ・漫画）・Google Books（小説・漫画）・RAWG（ゲーム）から検索して取り込み。API キーはサーバーの環境変数のみで管理。外部 ID で重複取り込みを防止、取得元へのリンク・出典を表示、取り込み後に手動で修正可能。API 障害時はプロバイダごとにエラーを表示し、手動登録へ誘導 |
| 検索 | `/explore`: タイトル・別名・タグ・制作者のキーワード検索（pg_trgm）、カテゴリ・ジャンル・タグ・制作者・公開年での絞り込み、5 種の並び替え、ページング |
| レビュー | **0〜10 点**の総合評価、任意の観点別評価（ストーリー・キャラクター・世界観・演出・音楽。**未評価は 0 点と区別**）、タイトル・Markdown 本文（プレビュー付き・生 HTML 非対応）、ネタバレ指定（全体の伏せ表示 + 本文中の `||部分ネタバレ||`）、タグ、画像 4 枚まで、公開 / 非公開 / 下書き、**確認画面**、ブラウザへの自動保存と復元、編集履歴（本人のみ閲覧）、1 作品 1 レビュー |
| ソーシャル | フォロー、いいね（楽観的 UI）、コメントと返信（1 階層）、コメントの編集・削除、フィード（フォロー中のレビュー・ライブラリ活動）、おすすめユーザー、ミュート・ブロック、通報 |
| 通知 | フォロー・いいね・コメント・返信・運営からのお知らせ。未読 / 既読の切り替え、すべて既読、未読フィルタ、ヘッダーの未読バッジ（60 秒ごとに更新）。ミュート・ブロック相手からの通知は作成しない |
| マイライブラリ | カテゴリごとの呼び名（例: 漫画「読書中」、ゲーム「プレイ中」）で 6 ステータス、進捗（% / 現在値・全体）、開始日・完了日、回数、ゲームのクリア状況、個人メモ（本人のみ閲覧）、お気に入り、カード / リスト表示、5 種の並び替え |
| ランキング | 総合（ベイズ平均）・高評価・人気・急上昇（直近 N 日と前の N 日の比較）・新作・レビュー数。カテゴリ別、全期間 / 今年 / 今月 / 直近 7 日（日本時間）。算出方法を画面に表示。**年間ベスト**（コミュニティ・カテゴリ別・個人） |
| 統計 | 個人: 作品数・完了率・レビュー数・平均評価・最頻評価・よく記録するカテゴリ・最高評価作品、月別推移・カテゴリ別割合・評価分布・観点別レーダー・年別推移の 5 グラフ、カテゴリ別内訳。期間（30 日 / 90 日 / 今年 / 過去 1 年 / 全期間）を選択可能。コミュニティ統計 |
| プロフィール・プライバシー | 自己紹介・Web サイト・アバター。**非公開プロフィール**では自己紹介・レビュー・ライブラリ・統計を本人と管理者以外から隠す（DB の RLS で強制） |
| 認証 | メール + パスワードでの登録・ログイン・ログアウト、確認メールの再送信、パスワード再設定 |
| 管理画面 | 利用状況（件数・直近の推移）、ユーザー検索・利用停止 / 解除（停止中は書き込み不可）、通報の対応（レビュー・コメントの削除、対応済み / 却下）、タグ削除、ランキング設定の変更、全体へのお知らせ送信 |
| トップページ | 検索、カテゴリ、急上昇、フォロー中の活動、新着レビュー、人気のレビュー、カテゴリ別人気作品、新作、総合・高評価ランキング、人気タグ・おすすめレビュアー |
| UX | ローディング・空状態・エラー画面、オフライン表示、モバイルのボトムナビ、キーボード操作可能な評価入力、レート制限時のメッセージ |

非ログインユーザーも公開コンテンツ（作品・公開レビュー・ランキング・公開プロフィール・コミュニティ統計）を閲覧できます。

### サンプルデータについて

`supabase/seed.sql` の作品・ユーザー・レビューはすべて**架空のデモデータ**です。作品には `is_sample = true` が付き、画面上に「サンプル」バッジと説明を表示して、実データと区別しています。本番環境には seed は適用されません。

## 未実装・制限事項

- **OAuth（Google 等）ログイン**: 未実装。メール + パスワードのみ
- **退会（アカウント削除）**: 画面からは未実装（管理者による利用停止のみ）
- **通知のリアルタイム配信**: 未実装。未読数は 60 秒ごとのポーリング
- **作品の重複統合・作品情報の編集履歴**: 未実装（似たタイトルの警告と外部 ID による重複防止のみ。編集履歴はレビューのみ）
- **日本語形態素解析による検索**: 未実装（pg_trgm による部分一致）
- **外部 API の実通信の検証**: マッパーは固定データでユニットテスト済みですが、この開発環境ではネットワーク制限により TMDB / AniList / RAWG への実通信は確認できていません（Google Books は利用上限エラーの表示まで確認）。API キーを設定した環境での動作確認が必要です
- **メール送信**: ローカルでは Supabase の Mailpit（`http://127.0.0.1:54324`）で確認。本番では Supabase に SMTP の設定が必要です
- 外部 API のキャッシュはサーバープロセス内のメモリ（+ Next.js の fetch キャッシュ）で、複数インスタンス間では共有されません

## 技術スタック

- **フロントエンド**: Next.js 16（App Router）/ React 19 / TypeScript / Tailwind CSS v4 / shadcn/ui（Radix UI）/ Lucide Icons
- **バックエンド**: Supabase（PostgreSQL / Auth / Storage / Row Level Security）
- **その他**: Recharts / React Hook Form / Zod / TanStack Query / Sonner
- **テスト**: Vitest（ユニット・統合）/ Playwright（E2E）

## アーキテクチャ

```
src/
├── app/                    # ルーティング（Server Components）
│   ├── actions/            # Server Actions（更新系。Zod で再検証）
│   ├── api/                # Route Handlers（外部 API 検索・類似作品・未読通知数）
│   ├── admin/              # 管理画面（requireAdmin + DB 側の is_admin()）
│   └── auth/callback/      # メール確認・パスワード再設定のコールバック
├── components/             # ui / layout / works / reviews / library / users / stats / admin / auth
├── lib/
│   ├── data/               # データアクセス層（server-only）
│   ├── external/           # 外部 API アダプタ（server-only。正規化・キャッシュ・タイムアウト）
│   ├── supabase/           # Supabase クライアント（browser / server / proxy）
│   ├── validations/        # Zod スキーマ（フォームとサーバーで共有）
│   ├── constants.ts        # カテゴリ・ラベル・カテゴリ固有項目の定義
│   ├── markdown.ts         # 安全な Markdown パーサ（React 要素として描画）
│   └── rating.ts / stats.ts / utils.ts
├── proxy.ts                # セッション更新 + 保護ページのリダイレクト
└── types/database.ts       # `supabase gen types` で生成した DB 型
supabase/
├── migrations/             # スキーマ・RLS・トリガー・RPC（7 ファイル）
├── seed.sql                # 開発用サンプルデータ（すべて架空）
└── config.toml
tests/
├── unit/                   # Vitest（評価・Markdown・統計・バリデーション・外部 API マッパー・キャッシュ）
├── integration/            # Vitest × ローカル Supabase（RLS・トリガー・RPC）
└── e2e/                    # Playwright（デスクトップ・モバイル）
```

- **読み取り**は Server Components から `lib/data/*`（`server-only`）を経由、**書き込み**は Server Actions。どちらも Cookie ベースのユーザーセッションで Supabase に接続し、**権限は DB の RLS・列権限・SECURITY DEFINER 関数で強制**します。
- **service_role キーは使用しません。** クライアントに渡るのは publishable（anon）キーのみです。外部 API キーは `NEXT_PUBLIC_` を付けないサーバー専用の環境変数です。
- 主要ルート: `/` `/explore` `/works/[id]` `/works/new` `/works/[id]/edit` `/reviews` `/reviews/new?work=` `/reviews/[id]` `/reviews/[id]/edit` `/rankings` `/rankings/yearly` `/library` `/statistics` `/feed` `/users/[id]` `/notifications` `/settings` `/login` `/register` `/forgot-password` `/reset-password` `/admin/*`。旧 URL（`/works` `/stats` `/following` `/signup`）はリダイレクトします。

### データベース設計

| テーブル | 概要 |
| --- | --- |
| `categories` | カテゴリマスタ（ステータスの呼び名を含む）。**行を追加して新カテゴリを追加可能** |
| `profiles` | `auth.users` と 1:1。公開設定・権限・利用停止状態。自己紹介等は列権限で隠し、`get_profile_details()` で権限確認の上返す |
| `works` | 作品。カテゴリ固有情報は `metadata`（jsonb）。外部取り込み元は `external_source` / `external_id`（一意）/ `external_data`（取り込み時点の値） |
| `genres` / `work_genres`、`tags` / `work_tags`、`creators` / `work_creators` | ジャンル・タグ・制作者（役割付き） |
| `work_stats` | レビュー数・平均評価・ライブラリ数・完了数・お気に入り数（トリガーで維持） |
| `reviews` / `review_scores` / `review_tags` / `review_images` / `review_revisions` | レビュー本体・観点別評価・タグ・画像・編集履歴 |
| `review_likes` / `comments` / `follows` / `user_blocks` / `user_mutes` | ソーシャル |
| `library_items` / `favorites` / `activity_logs` | ライブラリ・お気に入り・活動履歴（トリガーで記録） |
| `notifications` / `reports` / `ranking_settings` | 通知・通報・ランキング設定 |

主な RPC: `save_work` / `save_review`（関連データを 1 トランザクションで保存）、`search_works`、`get_rankings`、`get_user_stats`、`get_user_year_summary`、`get_community_stats`、`admin_*`。

#### セキュリティの要点

- 作品: 誰でも閲覧、ログインユーザーが登録、**登録者または管理者のみ**編集・削除
- レビュー: **本人のみ編集**、削除は本人または管理者。下書き・非公開は本人のみ閲覧。いいね数などの集計列はクライアントから変更不可
- 非公開プロフィールのレビュー・ライブラリ・統計・自己紹介は本人と管理者以外から参照不可（RLS と RPC の両方で判定）。ライブラリの個人メモは本人のみ
- ブロック中の相手とはいいね・コメント・フォロー不可。利用停止中のユーザーは書き込み不可
- 作品・レビュー・コメント・通報の投稿にレート制限（各テーブルの直近の投稿数を数える DB トリガー。管理者は対象外）
- Markdown は生 HTML を解釈せず、リンクは http(s) のみ
- Storage: `avatars` / `covers` は公開読み取り、`review-images` は非公開（閲覧可能なユーザーにのみ署名付き URL を発行）。書き込みは `<user_id>/` フォルダのみ、サイズと MIME タイプを制限
- セキュリティヘッダー（`X-Frame-Options` / `X-Content-Type-Options` / `Referrer-Policy` / `Permissions-Policy`）

### カテゴリの追加方法

1. `categories` に行を追加（例: `insert into categories (code, name, name_en, progress_unit, sort_order, status_labels) values ('drama', 'ドラマ', 'Drama', '話', 60, '{"planned":"未視聴","in_progress":"視聴中","completed":"視聴済み","on_hold":"中断","replanned":"再視聴予定","dropped":"断念"}');`）
2. 必要に応じて `src/lib/constants.ts` の `CATEGORY_DETAIL_FIELDS` にカテゴリ固有項目を定義（フォーム・バリデーション・詳細表示に自動反映）。外部 API を使う場合は `src/lib/external/` にアダプタを追加

## セットアップ

前提: Node.js 20+、Docker（ローカル Supabase 用）

```bash
npm install

# ローカル Supabase を起動（マイグレーションと seed が適用される）
npx supabase start

# 出力された API URL と Publishable key を設定（外部 API キーは任意）
cp .env.example .env.local

npm run dev
# → http://localhost:3000
```

デモアカウント（seed、パスワードはすべて `password123`）: `demo@example.com`（管理者）、`aoi` `ren` `mio` `kaito` `sora` `yuki`、`hina`（非公開プロフィール）。いずれも `@example.com`。

### 外部 API キー（任意）

| 変数 | 用途 | 取得先 |
| --- | --- | --- |
| `TMDB_READ_ACCESS_TOKEN` または `TMDB_API_KEY` | 映画 | https://www.themoviedb.org/settings/api |
| `RAWG_API_KEY` | ゲーム | https://rawg.io/apidocs |
| `GOOGLE_BOOKS_API_KEY` | 小説・漫画（未設定でも動作するが上限に達しやすい） | Google Cloud Console |
| （不要） | AniList: アニメ・漫画 | — |

未設定の API は検索結果に「API キーが未設定です」と表示され、手動登録は常に利用できます。TMDB の利用規約に従い、フッターに出典表記を表示しています。

### 本番（Supabase Cloud + Vercel など）へのデプロイ

```bash
npx supabase link --project-ref <project-ref>
npx supabase db push          # マイグレーション適用（seed は適用されません）
```

1. ホスティング先に `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_SITE_URL` と、必要な外部 API キーを設定
2. Supabase の Auth 設定で Site URL とリダイレクト URL（`https://<your-domain>/auth/callback`）を登録し、メール確認を有効化、SMTP を設定
3. 最初の管理者は SQL で設定: `update profiles set role = 'admin' where username = '<username>';`

## スクリプト

| コマンド | 内容 |
| --- | --- |
| `npm run dev` / `build` / `start` | 開発サーバー / ビルド / 本番起動 |
| `npm run lint` / `typecheck` | ESLint / TypeScript |
| `npm test` | ユニットテスト（Vitest） |
| `npm run test:integration` | RLS・トリガー・RPC の統合テスト（ローカル Supabase と `.env.local` が必要） |
| `npm run test:e2e` | E2E テスト（Playwright。ローカル Supabase + `npm run build` 済みであること。データを書き込むため実行前に `npm run db:reset` を推奨） |
| `npm run db:reset` | DB を初期化して seed を再投入 |
| `npm run db:types` | DB 型を再生成 |
