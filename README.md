# Review Archive

> 好きな作品を記録する。評価する。誰かの感想に出会う。

漫画・アニメ・映画・ゲーム・小説を対象とした、作品データベース・レビュー SNS・個人ライブラリ・ランキング・統計分析を統合したレビューコミュニティ Web アプリです。

## 主な機能

| 領域 | 機能 |
| --- | --- |
| 作品データベース | 作品の登録・編集・削除、別名、カバー画像（URL / Storage アップロード）、あらすじ、制作者（役割付き）、公開日、完結状態、タグ、外部 ID、**ジャンル固有情報**（漫画の出版社・掲載誌・巻数、アニメの話数・放送シーズン、映画の上映時間・製作国・出演者、ゲームのプラットフォーム、小説のレーベル・ページ数など） |
| 検索 | タイトル・別名・制作者名・タグの横断キーワード検索（pg_trgm インデックス）、ジャンル・完結状態・タグ絞り込み、5 種の並び替え、ページング |
| レビュー | 0.5 刻み星 5 つ（内部 10 段階）の評価、見出し・本文、ネタバレ伏せ表示、1 作品 1 レビュー（編集・削除可）、評価分布グラフ |
| ソーシャル | フォロー、いいね（楽観的 UI）、コメント、フォロー中タイムライン、おすすめユーザー、通知（フォロー・いいね・コメント） |
| マイライブラリ | 気になる / 進行中 / 完了 / 中断 / 断念、進捗、開始日・完了日、メモ、お気に入り、ライブラリ公開設定 |
| ランキング | 総合（ベイズ平均）・高評価・話題、ジャンル別、全期間 / 年間 / 月間 / 週間 |
| 統計・分析 | 登録数・完了率・平均評価などのサマリ、月別活動、ジャンル別割合・進捗、評価の傾向、ステータス内訳、よく触れているタグ（Recharts） |
| アカウント | メール + パスワードでの会員登録・ログイン、プロフィール編集、アバターアップロード |

非ログインユーザーも公開コンテンツ（作品・レビュー・ランキング・プロフィール）を閲覧できます。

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
│   ├── api/                # Route Handlers（未読通知数）
│   └── auth/callback/      # メール確認のコールバック
├── components/
│   ├── ui/                 # shadcn/ui ベースの共通 UI
│   ├── layout/             # ヘッダー・サイドバー・ボトムナビ等
│   └── works|reviews|library|users|stats|auth/
├── lib/
│   ├── data/               # データアクセス層（server-only）
│   ├── supabase/           # Supabase クライアント（browser / server / proxy）
│   ├── validations/        # Zod スキーマ（フォームとサーバーで共有）
│   ├── constants.ts        # ジャンル・ラベル・ジャンル固有項目の定義
│   └── rating.ts / stats.ts / utils.ts
├── proxy.ts                # セッション更新 + 保護ページのリダイレクト（旧 middleware）
└── types/database.ts       # `supabase gen types` で生成した DB 型
supabase/
├── migrations/             # スキーマ・RLS・トリガー・RPC
├── seed.sql                # 開発用サンプルデータ（すべて架空）
└── config.toml
tests/
├── unit/                   # Vitest
├── integration/            # Vitest × ローカル Supabase（RLS・トリガー検証）
└── e2e/                    # Playwright
```

- **読み取り**は Server Components から `lib/data/*`（`server-only`）を経由、**書き込み**は Server Actions。どちらも Cookie ベースのユーザーセッションで Supabase に接続し、**権限は DB の RLS で強制**します。
- **service_role キーは使用しません。** クライアントに渡るのは publishable（anon）キーのみです。
- DB 型は Supabase CLI で生成し、クエリ結果まで型安全に扱います。

### データベース設計

| テーブル | 概要 |
| --- | --- |
| `media_types` | ジャンルマスタ。**行を追加するだけで新ジャンル（ドラマ等）を追加可能** |
| `profiles` | `auth.users` と 1:1。サインアップ時にトリガーで自動作成 |
| `works` | 作品。ジャンル固有情報は `details`（jsonb）、外部 ID は `external_ids`（jsonb） |
| `creators` / `work_creators` | 制作者を役割（author / director / studio …）付きで正規化 |
| `tags` / `work_tags` | タグ |
| `work_stats` | レビュー数・平均評価・ライブラリ数などの集計（トリガーで維持） |
| `reviews` / `review_likes` / `review_comments` | レビュー・いいね・コメント |
| `follows` | フォロー関係 |
| `library_entries` | 個人ライブラリ |
| `notifications` | 通知（トリガーで生成） |

主な RPC: `save_work`（作品・制作者・タグを 1 トランザクションで保存）、`get_rankings`（ベイズ平均）、`get_user_stats`、`get_rating_distribution`、`get_popular_tags`。

#### セキュリティ（RLS）の要点

- 作品: 誰でも閲覧、ログインユーザーが登録、**登録者または管理者のみ**編集・削除
- レビュー・コメント・いいね・フォロー・ライブラリ: 本人の行のみ作成・更新・削除
- ライブラリ: 本人、または「ライブラリ公開」ユーザーのものだけ閲覧可
- 通知: 本人のみ閲覧。更新できるのは `is_read` 列のみ
- `profiles.role`・`works.created_by` などは列権限でクライアントから変更不可
- Storage: `avatars` / `covers` バケットは公開読み取り、書き込みは `<user_id>/` フォルダのみ

### ジャンルの追加方法

1. `media_types` に行を追加（例: `insert into media_types (code, name, name_en, progress_unit, sort_order) values ('drama', 'ドラマ', 'Drama', '話', 60);`）
2. 必要に応じて `src/lib/constants.ts` の `MEDIA_DETAIL_FIELDS` にジャンル固有項目を定義（フォーム・バリデーション・詳細表示に自動反映）

## セットアップ

前提: Node.js 20+、Docker（ローカル Supabase 用）

```bash
npm install

# ローカル Supabase を起動（マイグレーションと seed が適用される）
npx supabase start

# 出力された API URL と Publishable key を設定
cp .env.example .env.local

npm run dev
# → http://localhost:3000
```

デモアカウント（seed）: `demo@example.com` / `password123`（管理者）。ほかに `aoi` `ren` `mio` `kaito`（`@example.com`、パスワード同じ）。

### 本番（Supabase Cloud）へのデプロイ

```bash
npx supabase link --project-ref <project-ref>
npx supabase db push          # マイグレーション適用（seed は適用されません）
```

ホスティング先（Vercel など）に `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_SITE_URL` を設定し、Supabase の Auth 設定で Site URL とリダイレクト URL（`https://<your-domain>/auth/callback`）を登録してください。本番ではメール確認を有効にすることを推奨します（サインアップ後に確認メール案内を表示します）。

## スクリプト

| コマンド | 内容 |
| --- | --- |
| `npm run dev` / `build` / `start` | 開発サーバー / ビルド / 本番起動 |
| `npm run lint` / `typecheck` | ESLint / TypeScript |
| `npm test` | ユニットテスト（Vitest） |
| `npm run test:integration` | RLS・トリガーの統合テスト（ローカル Supabase と `.env.local` が必要） |
| `npm run test:e2e` | E2E テスト（Playwright。ローカル Supabase + `npm run build` 済みであること） |
| `npm run db:reset` | DB を初期化して seed を再投入 |
| `npm run db:types` | DB 型を再生成 |

## 今後の拡張候補

- 外部 API（TMDB / AniList / Google Books など）からの作品情報インポート（`external_ids` を利用）
- 通知のリアルタイム配信（Supabase Realtime）
- 作品データの重複統合・編集履歴、通報・モデレーション機能
- 全文検索の高度化（日本語形態素解析 / pgroonga）
