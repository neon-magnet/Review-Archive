# Review Archive 実装計画

本書は開発指示書（完全版）に対する実装計画・技術設計・DB 設計（ER 図）です。

## 0. 現状分析（初版からの差分）

初版（指示書 §4-1 までの情報で実装）は以下を備えています: 作品 DB・検索・レビュー（星評価）・いいね・コメント・フォロー・通知・ライブラリ・ランキング・統計・RLS・テスト。
完全版の要件に対し、次の差分を埋めます。

| 区分 | 主な差分 |
| --- | --- |
| ルーティング | `/explore` `/statistics` `/feed` `/register` `/reviews/new` `/reviews/[id]/edit` `/rankings/yearly` `/users/[id]`、パスワード再設定、管理画面 `/admin` |
| 作品 | `genres` マスタ、`original_title`、外部 API 取り込み（TMDB / AniList / Google Books / RAWG）、`external_source + external_id` による重複防止、外部データとユーザー投稿データの区別、公開年・ジャンル・制作者での検索 |
| レビュー | 10 点満点（0〜10）、カテゴリ別評価（任意・独立保存）、Markdown（部分ネタバレ記法）、タグ、画像添付、公開状態（公開 / 非公開 / 下書き）、確認画面、自動保存、編集履歴 |
| コミュニティ | プロフィール公開設定、平均評価・お気に入り表示、いいねしたレビュー一覧、コメント編集・返信、システムのお知らせ |
| ライブラリ | ジャンル別ステータス名、回数・進捗率・ジャンル別進捗詳細、`activity_logs` による履歴、カード / リスト切替、評価順・登録日順、`favorites` |
| ランキング | ジャンル別・新着・急上昇・高評価、年間ベスト（個人 / コミュニティ）、JST 基準、集計条件の設定テーブル化と説明 |
| 統計 | 期間切替、5 種のグラフ（棒・円・棒・折れ線・レーダー）、最も評価したジャンル・最高評価作品、コミュニティ統計 |
| セキュリティ | 利用停止、ブロック・ミュート、通報、レート制限（DB）、アップロード制限、セキュリティヘッダー |
| 管理 | ユーザー一覧・停止、レビュー / コメント確認・削除、通報対応、タグ削除、利用状況、お知らせ配信 |
| UX | セグメント別ローディング / エラー、オフライン表示、画像読み込み失敗時のフォールバック |

**DB について**: 未リリースのため、マイグレーションは完全版の設計で作り直します（ドメインごとに分割）。

## 1. 技術設計

| 層 | 採用技術 | 役割 |
| --- | --- | --- |
| UI | Next.js 16 App Router / React 19 / Tailwind v4 / shadcn/ui (Radix) / Lucide | Server Components で描画、操作部のみ Client Components |
| フォーム | React Hook Form + Zod | スキーマはクライアント・サーバーで共有 |
| 取得・キャッシュ | Server Components + `lib/data/*`（server-only）、TanStack Query（通知ポーリング、自動保存、外部検索） | |
| 更新 | Server Actions（`app/actions/*`）→ Supabase（ユーザーセッション） | 権限は RLS が最終判定 |
| 外部 API | `lib/external/*`（プロバイダごとのアダプタ + 正規化）、Route Handler 経由、プロセス内 TTL キャッシュ + Next.js の fetch キャッシュ（revalidate 1 時間）。DB キャッシュテーブルは採用しなかった | API キーはサーバーのみ |
| DB | PostgreSQL（Supabase）: RLS、トリガー、RPC、PGroonga（日本語全文検索）・pg_trgm、Realtime（通知） | 集計値はトリガーで維持 |
| グラフ | Recharts | |
| テスト | Vitest（unit / integration）、Playwright（E2E） | |

### ディレクトリ構成

```
src/
  app/
    (routes)…               # 指示書 §11 のページ + /admin, /forgot-password, /reset-password
    actions/                # Server Actions（ドメイン別）
    api/                    # Route Handlers（外部作品検索、未読数、自動保存）
  components/
    ui/                     # 共通 UI（shadcn/ui 準拠）
    layout/ works/ reviews/ library/ users/ stats/ rankings/ admin/ auth/
  lib/
    data/                   # データアクセス層（server-only）
    external/               # 外部 API アダプタ（tmdb / anilist / googleBooks / rawg）
    validations/            # Zod
    supabase/               # client / server / proxy
    constants.ts rating.ts stats.ts dates.ts markdown.ts
  proxy.ts
  types/database.ts         # 生成型
supabase/
  migrations/               # 01 core / 02 works / 03 reviews / 04 social / 05 library / 06 rankings & stats / 07 moderation / 08 storage
  seed.sql
tests/ unit/ integration/ e2e/
```

## 2. ルーティング

| URL | ページ | 認証 |
| --- | --- | --- |
| `/` | トップ | – |
| `/explore` | 作品探索（検索・絞り込み） | – |
| `/works/new` `/works/[id]/edit` | 作品登録（外部 API 取り込み / 手動）・編集 | 要 |
| `/works/[id]` | 作品詳細（統合済みの旧 ID は統合先へリダイレクト） | – |
| `/works/[id]/history` | 作品の編集履歴 | – |
| `/reviews` | レビュー一覧（新着 / 人気 / 高評価 / 低評価、いいねした） | – |
| `/reviews/[id]` | レビュー詳細 | – |
| `/reviews/new?work=` `/reviews/[id]/edit` | レビュー作成・編集（確認画面・自動保存） | 要 |
| `/rankings` `/rankings/yearly` | ランキング・年間ベスト | – |
| `/library` | マイライブラリ | 要 |
| `/statistics` | 統計・分析（個人 / コミュニティ） | 個人は要 |
| `/feed` | フォロー中の活動 | 要 |
| `/users/[id]` | プロフィール（ユーザー名または UUID） | – |
| `/notifications` `/settings` | 通知・設定 | 要 |
| `/login` `/register` `/forgot-password` `/reset-password` | 認証（OAuth は環境変数で有効化） | – |
| `/account-deleted` | アカウント削除の完了 | – |
| `/admin/**` | 管理画面（`/admin/works`: 重複作品の統合） | 管理者 |

旧 URL（`/works` `/stats` `/following` `/signup`）は新 URL へリダイレクトします。

## 3. データベース設計

### 方針

- 主キーは UUID（中間テーブルは複合主キー）。外部キーは `on delete cascade / set null` を明示。
- **レビューは 1 ユーザー 1 作品 1 件**（`unique (user_id, work_id)`）。編集前の内容は `review_revisions` に履歴として保存し、将来の再レビュー機能に備える。
- 評価は `overall_score smallint check (0..10)`。カテゴリ別評価は `review_scores` に**評価した項目だけ**行を作る（未評価 = 行なし。0 点とは区別）。
- 年間ランキング用に `reviews.published_at`、`library_items.completed_at`、`activity_logs.activity_date` を保持し、集計は `Asia/Tokyo` で年・月を切る。
- 集計値（平均・件数・いいね数など）はトリガーで `work_stats` / `reviews.like_count` 等に維持し、一覧・並び替えを高速化。
- 公開範囲: `profiles.is_public = false` のユーザーのレビュー・ライブラリ・お気に入りは本人と管理者のみ参照可（RLS）。
- 書き込みは `is_active_user()`（未停止）を RLS で要求。投稿系はトリガーでレート制限。

### ER 図

```mermaid
erDiagram
  profiles ||--o{ works : "created_by"
  categories ||--o{ works : category
  works ||--o{ work_genres : ""
  genres ||--o{ work_genres : ""
  works ||--o{ work_tags : ""
  tags ||--o{ work_tags : ""
  works ||--o{ work_creators : ""
  creators ||--o{ work_creators : ""
  works ||--|| work_stats : ""
  profiles ||--o{ reviews : writes
  works ||--o{ reviews : ""
  reviews ||--o{ review_scores : ""
  reviews ||--o{ review_tags : ""
  tags ||--o{ review_tags : ""
  reviews ||--o{ review_images : ""
  reviews ||--o{ review_revisions : history
  reviews ||--o{ review_likes : ""
  profiles ||--o{ review_likes : ""
  reviews ||--o{ comments : ""
  comments ||--o{ comments : "parent_id"
  profiles ||--o{ comments : ""
  profiles ||--o{ follows : follower
  profiles ||--o{ follows : following
  profiles ||--o{ library_items : ""
  works ||--o{ library_items : ""
  profiles ||--o{ activity_logs : ""
  works ||--o{ activity_logs : ""
  profiles ||--o{ favorites : ""
  works ||--o{ favorites : ""
  profiles ||--o{ notifications : recipient
  profiles ||--o{ reports : reporter
  profiles ||--o{ user_blocks : ""
  profiles ||--o{ user_mutes : ""

  profiles { uuid id PK "auth.users" text username UK text display_name text avatar_url text bio bool is_public user_role role timestamptz suspended_at }
  categories { text code PK text name text progress_unit jsonb status_labels int sort_order }
  works { uuid id PK text title text original_title text_arr aliases text description text category FK text cover_image_url date release_date work_status status text external_source text external_id jsonb metadata jsonb external_data uuid created_by FK }
  genres { uuid id PK text name text slug UK }
  tags { uuid id PK text name text slug UK }
  creators { uuid id PK text name }
  work_creators { uuid work_id PK text role PK uuid creator_id PK }
  work_stats { uuid work_id PK int review_count numeric score_avg int library_count int favorite_count }
  reviews { uuid id PK uuid user_id FK uuid work_id FK text title text body smallint overall_score bool is_spoiler review_status status int like_count int comment_count timestamptz published_at }
  review_scores { uuid id PK uuid review_id FK text category smallint score }
  review_images { uuid id PK uuid review_id FK text path }
  review_revisions { uuid id PK uuid review_id FK jsonb snapshot }
  review_likes { uuid user_id PK uuid review_id PK }
  comments { uuid id PK uuid review_id FK uuid user_id FK uuid parent_id FK text body }
  follows { uuid follower_id PK uuid following_id PK }
  library_items { uuid id PK uuid user_id FK uuid work_id FK library_status status int progress jsonb progress_detail int consumption_count date started_at date completed_at text personal_note }
  activity_logs { uuid id PK uuid user_id FK uuid work_id FK activity_type activity_type date activity_date int progress int duration_minutes text note }
  favorites { uuid user_id PK uuid work_id PK }
  notifications { uuid id PK uuid recipient_id FK uuid actor_id FK notification_type type uuid target_id text title text body bool is_read }
  reports { uuid id PK uuid reporter_id FK report_target target_type uuid target_id text reason text details report_status status }
  user_blocks { uuid blocker_id PK uuid blocked_id PK }
  user_mutes { uuid muter_id PK uuid muted_id PK }
  ranking_settings { text key PK int min_reviews int prior_weight }
```

（`works.creator` は正規化して `creators / work_creators` で役割付きに管理。`works.metadata` はジャンル固有情報。）

## 4. 開発フェーズと確認方法

| Phase | 内容 | 動作確認 |
| --- | --- | --- |
| 1 基盤 | DB 再設計・型生成・認証（登録 / ログイン / ログアウト / 再設定 / メール確認 / OAuth 拡張点）・共通レイアウト・ルート変更 | 型検査、ビルド、認証 E2E |
| 2 作品・レビュー | 作品 DB・外部 API 取り込み・検索・詳細、レビュー投稿 / 編集 / 削除 / 下書き / 確認 / 自動保存 / Markdown / 画像 / カテゴリ評価 | 統合テスト（RLS・制約）、E2E |
| 3 コミュニティ | プロフィール公開設定・フォロー・いいね・コメント（編集・返信）・通知（お知らせ含む）・フィード | 統合テスト、E2E |
| 4 ライブラリ・統計 | ステータス名切替・履歴・カード / リスト・統計ダッシュボード（期間・5 グラフ）・コミュニティ統計 | 統合 / E2E |
| 5 ランキング | 種類別・期間別・年間ベスト（個人 / コミュニティ, JST）・公平性設定 | ユニット（JST 境界）、統合（集計） |
| 6 品質 | 管理画面・通報・ブロック / ミュート・レート制限・ヘッダー・エラー UX・全テスト・README | 全テスト、スクリーンショット確認 |
| 7 追加機能 | PGroonga 日本語全文検索、作品の編集履歴・重複統合、アカウント削除、OAuth ログイン、Realtime 通知 | 統合テスト（検索・統合・削除・Realtime の RLS）、E2E |

## 5. 前提・判断事項

- **外部 API キー**: TMDB・RAWG はキーが必要（`TMDB_API_KEY` / `RAWG_API_KEY`）。AniList はキー不要、Google Books は任意（`GOOGLE_BOOKS_API_KEY`）。未設定・取得失敗時は該当プロバイダを無効化し、手動登録で利用可能。
- **利用規約**: TMDB は帰属表示（ロゴ / 文言）が必要なため、取り込み元の表示とクレジットを出す。画像はホットリンク（各サービスの CDN URL）とし、再配布しない。
- **プロフィール非公開**: 非公開ユーザーのレビュー・ライブラリ・お気に入りは本人と管理者のみ閲覧可能（フォロワーへの限定公開は将来拡張）。
- **ジャンル用語**: 指示書の「漫画・アニメ…」= `categories`（works.category）、「SF・ファンタジー…」の内容ジャンル = `genres`（管理者が管理するマスタ）、自由入力 = `tags`。
- **評価**: 総合・カテゴリとも 0〜10 の整数。
