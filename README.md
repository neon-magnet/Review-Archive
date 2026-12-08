# Review Archive

> 好きな作品を記録する。評価する。誰かの感想に出会う。

漫画・アニメ・映画・ゲーム・小説を対象とした、作品データベース・レビュー SNS・個人ライブラリ・ランキング・統計分析を統合したレビューコミュニティ Web アプリです。カテゴリは DB の行を追加することで増やせます（後述）。

## 実装済みの機能

| 領域 | 機能 |
| --- | --- |
| 作品データベース | 作品の登録・編集・削除、**編集履歴**（`/works/[id]/history`。保存ごとに作品情報・制作者・ジャンル・タグのスナップショットを残し、項目ごとの変更前 / 変更後を表示。登録者・管理者は**過去の版に戻せる**（戻した操作も履歴に残る））、原題・別名、カバー画像（URL / Storage アップロード）、あらすじ、制作者（役割付き）、公開日、完結状態、ジャンル（18 種）、タグ、**カテゴリ固有情報**（漫画: 出版社・掲載誌・巻数・連載状態 / アニメ: 話数・放送シーズン・放送期間 / 映画: 上映時間・製作国・出演者 / ゲーム: プラットフォーム・プレイ人数・クリア目安時間 / 小説: 出版社・ページ数・シリーズ・ISBN）。新規登録時に似たタイトルの作品を警告。**メディアミックスの横断**（原作・メディア化・続編・スピンオフ・リメイク・関連作品を関連付け、作品ページに「原作」「アニメ化」などの関係名と「原作1〜5巻に相当」「続きは原作6巻から」の案内を表示。`/works/[id]/franchise` でシリーズ全体（再帰 CTE で関係をたどる）と、関係ごとに「両方を評価した人 / 片方だけの人」の平均点を比較。関連付けはどちらかの作品の登録者または管理者） |
| 外部 API 連携 | TMDB（映画）・AniList（アニメ・漫画）・Google Books（小説・漫画）・RAWG（ゲーム）から検索して取り込み。API キーはサーバーの環境変数のみで管理。外部 ID で重複取り込みを防止、取得元へのリンク・出典を表示、取り込み後に手動で修正可能。API 障害時はプロバイダごとにエラーを表示し、手動登録へ誘導 |
| 検索 | `/explore`: タイトル・別名・タグ・制作者の**日本語全文検索**（PGroonga。MeCab による形態素解析インデックス、NFKC 正規化で全角 / 半角・ひらがな / カタカナ・長音の表記ゆれを吸収、空白区切りは AND 検索、関連度順の並び替え）。部分一致を必ず含め、英数字のタイポは pg_trgm の類似度で補完。カテゴリ・ジャンル・タグ・制作者・公開年での絞り込み、6 種の並び替え、ページング |
| レビュー | **0〜10 点**の総合評価、任意の観点別評価（ストーリー・キャラクター・世界観・演出・音楽。**未評価は 0 点と区別**）、タイトル・Markdown 本文（プレビュー付き・生 HTML 非対応）、ネタバレ指定（全体の伏せ表示 + 本文中の `||部分ネタバレ||`）、**進捗連動のネタバレ回避**（「何話・何巻時点の感想か」を記録。閲覧者がその作品を視聴・読書の途中なら、ライブラリの進捗より先の時点のレビューは一覧・詳細で本文を自動で伏せる。完了済み・未登録・未ログインの閲覧者には従来のネタバレ指定のみ適用。投稿時はライブラリの進捗を初期値にする。映画など進捗の単位がないカテゴリは対象外）、タグ、画像 4 枚まで、公開 / 非公開 / 下書き、**確認画面**、ブラウザへの自動保存と復元、編集履歴（本人のみ閲覧）、1 作品 1 レビュー |
| ソーシャル | フォロー、いいね（楽観的 UI）、コメントと返信（1 階層）、コメントの編集・削除、フィード（フォロー中のレビュー・ライブラリ活動）、おすすめユーザー、ミュート・ブロック、通報 |
| 通知 | フォロー・いいね・コメント・返信・運営からのお知らせ。未読 / 既読の切り替え、すべて既読、未読フィルタ、ヘッダーの未読バッジ。**Supabase Realtime で即時に反映**し、新着をトースト表示（RLS により本人宛ての通知のみ配信。接続できない場合は 60 秒ごとのポーリングで補完）。ミュート・ブロック相手からの通知は作成しない |
| マイライブラリ | カテゴリごとの呼び名（例: 漫画「読書中」、ゲーム「プレイ中」）で 6 ステータス、進捗（% / 現在値・全体）、開始日・完了日、回数、ゲームのクリア状況、個人メモ（本人のみ閲覧）、お気に入り、カード / リスト表示、5 種の並び替え |
| ランキング | 総合（ベイズ平均）・高評価・人気・急上昇（直近 N 日と前の N 日の比較）・新作・レビュー数。カテゴリ別、全期間 / 今年 / 今月 / 直近 7 日（日本時間）。算出方法を画面に表示。**年間ベスト**（コミュニティ・カテゴリ別・個人） |
| 統計 | 個人: 作品数・完了率・レビュー数・平均評価・最頻評価・よく記録するカテゴリ・最高評価作品、月別推移・カテゴリ別割合・評価分布・観点別レーダー・年別推移の 5 グラフ、カテゴリ別内訳。期間（30 日 / 90 日 / 今年 / 過去 1 年 / 全期間）を選択可能。コミュニティ統計 |
| プロフィール・プライバシー | 自己紹介・Web サイト・アバター。**非公開プロフィール**では自己紹介・レビュー・ライブラリ・統計を本人と管理者以外から隠す（DB の RLS で強制） |
| 認証・アカウント | メール + パスワードでの登録・ログイン・ログアウト、確認メールの再送信、パスワード再設定。**OAuth ログイン**（Google / GitHub / Discord / X / Apple。環境変数で有効化したものだけ表示、PKCE）。**アカウント削除**（ユーザー名の確認入力が必要。レビュー・コメント・ライブラリ・通知・アバター / レビュー画像を削除し、登録した作品は登録者を匿名化して残す。最後の管理者は削除不可）。**データのダウンロード**（設定画面から、レビュー・ライブラリと個人メモ・お気に入り・コメント・フォローなどを JSON で、レビューとライブラリを CSV で。CSV は Excel で開ける UTF-8 BOM 付きで、数式インジェクション対策済み） |
| 管理画面 | 利用状況（件数・直近の推移）、ユーザー検索・利用停止 / 解除（停止中は書き込み不可）、通報の対応（レビュー・コメントの削除、対応済み / 却下）、タグ削除、ランキング設定の変更、全体へのお知らせ送信、**重複作品の統合**（重複候補の自動抽出、統合前の比較表示、レビュー・ライブラリ・お気に入り・活動履歴・制作者・ジャンル・タグ・別名・外部 ID・通報を統合先へ移動。同じユーザーのレビューが重複した場合は公開中・更新が新しい方を残し、もう一方はレビューの編集履歴に保存。旧 URL は統合先へ 308 リダイレクト） |
| トップページ | 検索、カテゴリ、急上昇、フォロー中の活動、新着レビュー、人気のレビュー、カテゴリ別人気作品、新作、総合・高評価ランキング、人気タグ・おすすめレビュアー |
| 検索エンジン・PWA | `sitemap.xml`（公開中の作品・レビュー・公開プロフィールのみ。匿名の権限で取得するため非公開データは含まれない）、`robots.txt`（ログインが必要なページ・API は対象外）、作品・レビューの OGP / canonical（ネタバレ指定のレビューは本文を共有カードに出さない）、Web アプリマニフェストとアイコン（ホーム画面に追加可能） |
| UX | ローディング・空状態・エラー画面、オフライン表示、モバイルのボトムナビ、キーボード操作可能な評価入力、レート制限時のメッセージ |

非ログインユーザーも公開コンテンツ（作品・公開レビュー・ランキング・公開プロフィール・コミュニティ統計）を閲覧できます。

### サンプルデータについて

`supabase/seed.sql` の作品・ユーザー・レビューはすべて**架空のデモデータ**です。作品には `is_sample = true` が付き、画面上に「サンプル」バッジと説明を表示して、実データと区別しています。本番環境には seed は適用されません。

## 未実装・制限事項

- **OAuth ログインの実プロバイダでの検証**: ローカルで GitHub プロバイダをダミーのクライアント ID で有効化し、ボタン → Supabase の authorize → GitHub の認可画面まで遷移することを確認しました（PKCE）。実際のクライアント ID / シークレットでのログイン完了（コールバック後のセッション確立とプロフィール自動作成）は、この開発環境では確認できていません
- **外部 API の実通信の検証**: マッパーは固定データでユニットテスト済みですが、この開発環境ではネットワーク制限により TMDB / AniList / RAWG への実通信は確認できていません（Google Books は利用上限エラーの表示まで確認）。API キーを設定した環境での動作確認が必要です
- **メール送信**: ローカルでは Supabase の Mailpit（`http://127.0.0.1:54324`）で確認。本番では Supabase に SMTP の設定が必要です
- 外部 API のキャッシュはサーバープロセス内のメモリ（+ Next.js の fetch キャッシュ）で、複数インスタンス間では共有されません
- 検索の形態素解析は PGroonga の `TokenMecab` を使います。`TokenMecab` が使えない PGroonga 環境ではマイグレーションが自動で `TokenBigram`（N-gram）に切り替えます（両方の設定で検索の統合テストが通ることを確認済み。Supabase Cloud でどちらになるかは未確認）
- メディアミックスの関連付けは、どちらかの作品の登録者または管理者のみ可能です（一般ユーザーからの関連付けの提案・承認の仕組みはありません）
- 進捗連動のネタバレ回避はレビュー本文が対象です。コメント欄は伏せません。また、伏せた本文も「表示する」操作で読めるようにページには含めて送っています（閲覧制限ではなく、うっかり目に入るのを防ぐ機能です）
- 統合した作品を元に戻す機能はありません（統合前の状態は統合先の編集履歴に残り、作品情報はその版に戻せますが、移動したレビュー等は戻りません）
- Service Worker によるオフライン動作（PWA のキャッシュ）は未実装です。マニフェストとアイコンのみ対応しています
- アカウント削除時、作品用にアップロードしたカバー画像（`covers/<user_id>/`）は作品に使われ続けるため削除しません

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
├── unit/                   # Vitest（評価・Markdown・統計・バリデーション・外部 API マッパー・キャッシュ・作品履歴の差分・OAuth 設定）
├── integration/            # Vitest × ローカル Supabase（RLS・トリガー・RPC・全文検索・編集履歴 / 統合・アカウント削除・Realtime・メディアミックス / レビューの時点）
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
| `notifications` / `reports` / `ranking_settings` | 通知（Realtime の publication に追加）・通報・ランキング設定 |
| `work_revisions` / `work_redirects` | 作品の編集履歴（スナップショット）・統合した作品の旧 ID → 統合先 |
| `work_relations` | 作品関係（「from は to の adaptation / sequel / spin_off / remake / related」。2 作品の間に 1 本、自己ループ不可。統合時は統合先へ付け替え） |

主な RPC: `save_work` / `save_review`（関連データを 1 トランザクションで保存）、`search_works`（PGroonga）、`delete_my_account`、`admin_merge_works`、`restore_work_revision`、`get_work_franchise`（再帰 CTE）、`franchise_rating_comparison`、`get_rankings`、`get_user_stats`、`get_user_year_summary`、`get_community_stats`、`admin_*`。

#### セキュリティの要点

- 作品: 誰でも閲覧、ログインユーザーが登録、**登録者または管理者のみ**編集・削除
- レビュー: **本人のみ編集**、削除は本人または管理者。下書き・非公開は本人のみ閲覧。いいね数などの集計列はクライアントから変更不可
- 非公開プロフィールのレビュー・ライブラリ・統計・自己紹介は本人と管理者以外から参照不可（RLS と RPC の両方で判定）。ライブラリの個人メモは本人のみ
- ブロック中の相手とはいいね・コメント・フォロー不可。利用停止中のユーザーは書き込み不可
- 作品・レビュー・コメント・通報の投稿にレート制限（各テーブルの直近の投稿数を数える DB トリガー。管理者は対象外）
- 作品関係: 誰でも閲覧、登録はどちらかの作品の登録者または管理者（`created_by` の偽装は RLS で拒否）、削除は登録した本人・どちらかの作品の登録者・管理者
- 作品の編集履歴・統合の転送先はクライアントから書き込めず、記録は編集権限を確認する security definer 関数のみ。統合は管理者のみ
- アカウント削除は本人のみ（`auth.uid()` の行だけを削除する RPC。service_role キーは使わない）
- Realtime の購読は購読者のトークンで RLS を評価するため、他人宛ての通知は filter を指定しても配信されない（統合テストで確認）
- Markdown は生 HTML を解釈せず、リンクは http(s) のみ
- Storage: `avatars` / `covers` は公開読み取り、`review-images` は非公開（閲覧可能なユーザーにのみ署名付き URL を発行）。書き込みは `<user_id>/` フォルダのみ、サイズと MIME タイプを制限
- セキュリティヘッダー（`X-Frame-Options` / `X-Content-Type-Options` / `Referrer-Policy` / `Permissions-Policy`）

### カテゴリの追加方法

1. `categories` に行を追加（例: `insert into categories (code, name, name_en, progress_unit, sort_order, status_labels) values ('drama', 'ドラマ', 'Drama', '話', 60, '{"planned":"未視聴","in_progress":"視聴中","completed":"視聴済み","on_hold":"中断","replanned":"再視聴予定","dropped":"断念"}');`）
2. 必要に応じて `src/lib/constants.ts` の `CATEGORY_DETAIL_FIELDS` にカテゴリ固有項目を定義（フォーム・バリデーション・詳細表示に自動反映）。外部 API を使う場合は `src/lib/external/` にアダプタを追加

## セットアップ

このプロジェクトは、**データベースサーバーを Docker で自分のパソコン上に立てて使う**構成を標準にしています。
`npm run db:start` で PostgreSQL 17 と認証・ストレージ・リアルタイムなどの周辺サービスがコンテナとして起動し、アプリはそこに接続します。
DB に直接つないで SQL を学ぶ方法（psql・GUI の接続情報、練習問題、マイグレーション、バックアップ）は **[docs/DATABASE_GUIDE.md](docs/DATABASE_GUIDE.md)** を参照してください。

前提: Node.js 20+、Docker（Windows / Mac は Docker Desktop を起動しておく）

```bash
npm install

# DB サーバー（Docker コンテナ）を起動。初回はマイグレーションと seed が適用される
npm run db:start

# 出力された API URL と Publishable key を設定（外部 API キーは任意）
# あとから確認するときは npm run db:status
cp .env.example .env.local

npm run dev
# → http://localhost:3000
```

| 接続先 | URL |
| --- | --- |
| アプリ | http://localhost:3000 |
| PostgreSQL（psql・GUI クライアント） | `127.0.0.1:54322`（ユーザー / パスワード: `postgres` / `postgres`）。`npm run db:psql` でも接続可 |
| DB 管理画面（Supabase Studio） | http://127.0.0.1:54323 |
| 送信メールの確認（Mailpit） | http://127.0.0.1:54324 |

作業を終えるときは `npm run db:stop`（データはボリュームに残り、次回の `db:start` で引き継がれます）。

デモアカウント（seed、パスワードはすべて `password123`）: `demo@example.com`（管理者）、`aoi` `ren` `mio` `kaito` `sora` `yuki`、`hina`（非公開プロフィール）。いずれも `@example.com`。

### 外部 API キー（任意）

| 変数 | 用途 | 取得先 |
| --- | --- | --- |
| `TMDB_READ_ACCESS_TOKEN` または `TMDB_API_KEY` | 映画 | https://www.themoviedb.org/settings/api |
| `RAWG_API_KEY` | ゲーム | https://rawg.io/apidocs |
| `GOOGLE_BOOKS_API_KEY` | 小説・漫画（未設定でも動作するが上限に達しやすい） | Google Cloud Console |
| （不要） | AniList: アニメ・漫画 | — |

未設定の API は検索結果に「API キーが未設定です」と表示され、手動登録は常に利用できます。TMDB の利用規約に従い、フッターに出典表記を表示しています。

### OAuth ログイン（任意）

1. 各プロバイダでOAuth アプリを作成し、コールバック URL に `http://127.0.0.1:54321/auth/v1/callback`（本番は `https://<project-ref>.supabase.co/auth/v1/callback`）を登録
2. ローカル: `supabase/config.toml` の `[auth.external.google]` / `[auth.external.github]` を `enabled = true` にし、`SUPABASE_AUTH_EXTERNAL_<PROVIDER>_CLIENT_ID` / `_SECRET` を環境変数で渡して `npx supabase start`。本番: Supabase ダッシュボードの Authentication → Providers で設定
3. アプリ側の `AUTH_OAUTH_PROVIDERS` に表示するプロバイダをカンマ区切りで指定（例: `google,github`）

クライアントシークレットは Supabase 側にのみ置き、アプリのコード・クライアントには渡しません。OAuth で登録したユーザーのユーザー名は `user_xxxxxxxxxx` 形式で自動作成され、設定画面から変更できます。

### （任意）インターネットに公開する場合: Supabase Cloud + Vercel など

```bash
npx supabase link --project-ref <project-ref>
npx supabase db push          # マイグレーション適用（seed は適用されません）
```

1. ホスティング先に `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_SITE_URL` と、必要な外部 API キー・`AUTH_OAUTH_PROVIDERS` を設定
   - 拡張機能 `pgroonga` と Realtime はマイグレーションで有効化されます（Database → Extensions / Replication で確認できます）
2. Supabase の Auth 設定で Site URL とリダイレクト URL（`https://<your-domain>/auth/callback`）を登録し、メール確認を有効化、SMTP を設定
3. 最初の管理者は SQL で設定: `update profiles set role = 'admin' where username = '<username>';`

## スクリプト

| コマンド | 内容 |
| --- | --- |
| `npm run dev` / `build` / `start` | 開発サーバー / ビルド / 本番起動 |
| `npm run lint` / `typecheck` | ESLint / TypeScript |
| `npm test` | ユニットテスト（Vitest） |
| `npm run test:integration` | RLS・トリガー・RPC・検索・Realtime の統合テスト（ローカル Supabase と `.env.local` が必要。Realtime が起動していない場合その項目はスキップ） |
| `npm run test:e2e` | E2E テスト（Playwright。ローカル Supabase + `npm run build` 済みであること。データを書き込むため実行前に `npm run db:reset` を推奨） |
| `npm run db:start` / `db:stop` | DB サーバー（Docker コンテナ）の起動 / 停止（停止してもデータは残る） |
| `npm run db:status` | 接続 URL・キーの表示 |
| `npm run db:psql` | コンテナ内の psql で DB に接続（psql のインストール不要） |
| `npm run db:backup` | データを `backups/data.sql` に書き出し（復元方法は docs/DATABASE_GUIDE.md） |
| `npm run db:reset` | DB を初期化して seed を再投入 |
| `npm run db:types` | DB 型を再生成 |
