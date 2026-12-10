# データベース学習ガイド（Docker でのローカル DB）

Review Archive は、Docker 上で動く PostgreSQL をデータベースサーバーとして使います。
`npm run db:start`（= `supabase start`）で PostgreSQL と周辺サービスがコンテナとして立ち上がり、
アプリはその DB に接続して動きます。このガイドでは、その DB に直接つないで SQL を学ぶ方法をまとめます。

> ここで紹介する SQL はすべて seed データ入りのローカル DB で実行して動作を確認しています。

---

## 1. 構成

`npm run db:start` で起動する主なコンテナです（`docker ps` で確認できます）。

| コンテナ | 役割 | ホストからの接続先 |
| --- | --- | --- |
| `supabase_db_review-archive` | **PostgreSQL 17 本体**（拡張: PGroonga・pg_trgm など） | `127.0.0.1:54322` |
| `supabase_studio_…` | ブラウザで使える DB 管理画面（テーブル閲覧・SQL エディタ） | http://127.0.0.1:54323 |
| `supabase_kong_…` | API の入り口。アプリはここ経由で DB にアクセスする | `127.0.0.1:54321` |
| `supabase_rest_…`（PostgREST） | テーブル・関数を HTTP API に変換 | （kong 経由） |
| `supabase_auth_…`（GoTrue） | ログイン・ユーザー管理（`auth` スキーマを使う） | （kong 経由） |
| `supabase_storage_…` | 画像ファイルの保存（`storage` スキーマを使う） | （kong 経由） |
| `supabase_realtime_…` | 通知のリアルタイム配信（DB の変更を WebSocket で送る） | （kong 経由） |
| `supabase_inbucket_…`（Mailpit） | 送信メールの確認用 | http://127.0.0.1:54324 |

```
ブラウザ ─▶ Next.js（:3000） ─▶ kong（:54321） ─▶ PostgREST / Auth / Storage / Realtime ─▶ PostgreSQL（:54322）
                                                                            あなた（psql / GUI） ─┘
```

アプリは SQL を直接投げず、PostgREST（API）を通して DB を読み書きします。
そのため「誰が何を見られるか」は DB 側の **RLS（行レベルセキュリティ）** で決まります（§5-6）。

## 2. 起動・停止・データの扱い

| コマンド | 内容 | データ |
| --- | --- | --- |
| `npm run db:start` | コンテナを起動（初回はイメージのダウンロードに数分かかる） | 前回のデータを引き継ぐ |
| `npm run db:status` | 接続 URL・キーの表示 | – |
| `npm run db:stop` | コンテナを停止 | Docker ボリュームに**残る** |
| `npm run db:reset` | DB を作り直し、マイグレーションと seed を適用し直す | **消える**（seed の状態に戻る） |
| `npx supabase stop --no-backup` | 停止してボリュームも削除 | **消える** |

前提: Docker（Windows / Mac は Docker Desktop）が起動していること。

## 3. 接続する

### psql（コマンドライン）

psql をインストールしなくても、コンテナの中の psql を使えます。

```bash
npm run db:psql
```

よく使うメタコマンド:

| コマンド | 内容 |
| --- | --- |
| `\dt public.*` | テーブル一覧 |
| `\d works` | テーブルの列・インデックス・制約・トリガー |
| `\df public.*` | 関数一覧 |
| `\dp reviews` | 権限（GRANT）と RLS ポリシー |
| `\x` | 縦表示の切り替え（列が多いとき） |
| `\q` | 終了 |

### GUI クライアント（TablePlus・DBeaver・pgAdmin など）

| 項目 | 値 |
| --- | --- |
| ホスト | `127.0.0.1` |
| ポート | `54322` |
| ユーザー / パスワード | `postgres` / `postgres` |
| データベース | `postgres` |

### Supabase Studio

http://127.0.0.1:54323 を開くと、テーブルの中身の閲覧や SQL エディタが使えます。

> `postgres` ユーザーは RLS を無視できる管理者です。アプリの利用者として見えるデータを確かめたいときは §5-6 の方法を使います。

## 4. スキーマの読み方

テーブルや関数はすべて `supabase/migrations/` の SQL で定義しています。番号順に読むと全体像がつかめます。

| ファイル | 内容 |
| --- | --- |
| `…000100_core.sql` | カテゴリ、プロフィール（`auth.users` と 1:1）、権限ヘルパー関数 |
| `…000200_works.sql` | 作品・制作者・ジャンル・タグ、作品保存の関数 `save_work` |
| `…000300_library.sql` | ライブラリ・お気に入り・活動履歴、集計テーブル `work_stats` |
| `…000400_reviews.sql` | レビュー・観点別評価・画像・編集履歴 |
| `…000500_social.sql` | いいね・コメント・フォロー・ブロック・通知 |
| `…000600_rankings_stats.sql` | 検索・ランキング・統計の関数 |
| `…000700_moderation_storage.sql` | 通報・管理者用関数・画像ストレージの権限 |
| `…000800_fulltext_search.sql` | PGroonga による日本語全文検索 |
| `…000900_work_history_merge.sql` | 作品の編集履歴・重複統合 |
| `…001000_account_deletion.sql` | アカウント削除 |
| `…001100_realtime_notifications.sql` | 通知のリアルタイム配信 |
| `…001200_work_revision_restore.sql` | 作品を過去の版に戻す |
| `…001300_media_mix_relations.sql` | 作品関係（原作・メディア化・続編など）、再帰 CTE でシリーズを求める関数、評価の比較 |
| `…001400_review_progress_point.sql` | レビューの「何話・何巻時点の感想か」（`reviews.progress_point`） |

テーブル同士の関係は `docs/IMPLEMENTATION_PLAN.md` の ER 図を参照してください。

## 5. 練習問題

`npm run db:psql` で接続して試してください。データを変更する例は `begin; … rollback;` で囲んでいるので、実行しても元に戻ります。

### 5-1. JOIN: 評価の高い作品

```sql
select w.title, c.name as category, s.review_count, s.score_avg
from works w
join categories c on c.code = w.category
join work_stats s on s.work_id = w.id
where s.review_count > 0
order by s.score_avg desc
limit 5;
```

### 5-2. GROUP BY: カテゴリごとのレビュー数と平均点

```sql
select w.category, count(*) as reviews, round(avg(r.overall_score), 2) as avg_score
from reviews r
join works w on w.id = r.work_id
where r.status = 'published'
group by w.category
order by reviews desc;
```

### 5-3. ウィンドウ関数: カテゴリ内の順位

```sql
select category, title, score_avg,
       rank() over (partition by category order by score_avg desc nulls last) as rnk
from works w
join work_stats s on s.work_id = w.id
where s.review_count > 0
order by category, rnk;
```

### 5-4. トランザクション

```sql
begin;
delete from reviews;          -- 全レビューを削除（!）
select count(*) from reviews; -- 0
rollback;                     -- 取り消し
select count(*) from reviews; -- 元の件数に戻る
```

### 5-5. トリガー: ステータス変更が活動履歴に記録される

```sql
begin;
update library_items set status = 'completed'
where id = (select l.id from library_items l join profiles p on p.id = l.user_id
            where p.username = 'aoi' and l.status <> 'completed' limit 1)
returning status;

-- トリガー library_items_log_activity が自動で追加した行
select a.type, a.from_status, a.to_status
from activity_logs a join profiles p on p.id = a.user_id
where p.username = 'aoi'
order by a.created_at desc
limit 1;
rollback;
```

トリガーの定義は `\d library_items` の「Triggers」で確認できます。

### 5-6. RLS: ユーザーごとに見えるデータが変わる

```sql
-- 管理者（postgres）からは全件見える
select count(*) as all_reviews, count(*) filter (where status <> 'published') as hidden from reviews;

-- 未ログイン（anon ロール）として実行
begin;
set local role anon;
select count(*) as anon_can_see from reviews;  -- 下書き・非公開・非公開プロフィールの分が減る
rollback;

-- ユーザー aoi としてログインしている状態を再現
begin;
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from public.profiles where username = 'aoi'), 'role', 'authenticated')::text, true);
select count(*) from reviews;
update reviews set overall_score = 1 where user_id <> auth.uid();  -- 他人のレビューは更新できない → UPDATE 0
rollback;
```

ポリシーの一覧は `\dp reviews`、または `select * from pg_policies where tablename = 'reviews';` で確認できます。

### 5-7. インデックスと実行計画

```sql
-- PGroonga のインデックスが使われることを確認
explain analyze
select title from works where search_text &@~ public.search_normalize('ろーぐ');
```

`search_text` は表記ゆれを統一した形（ひらがな・半角英小文字など）で保存しているため、検索語にも同じ
`public.search_normalize()` をかけます。アプリの検索は関数 `search_works` にまとめてあります。

```sql
select title from public.search_works(p_q => 'ﾈｵﾝ', p_sort => 'relevance');
```

### 5-8. 再帰 CTE: シリーズ（つながっている作品）をすべてたどる

`work_relations` の 1 行は「from は to の <type>」（例: TVアニメ は 原作漫画 の adaptation）です。
関係を向きを無視してたどると、原作 → アニメ → 劇場版 → … のようにシリーズ全体が求まります。

```sql
with recursive walk (work_id, depth, path) as (
  -- 非再帰項: 起点の作品
  select id, 0, array[id] from works where title = '星降る図書館の司書'
  union all
  -- 再帰項: 1 辺ずつ進む。path に通った作品を記録し、同じ作品に戻らない（循環の防止）
  select n.next_id, walk.depth + 1, walk.path || n.next_id
  from walk
  cross join lateral (
    select r.to_work_id as next_id from work_relations r where r.from_work_id = walk.work_id
    union all
    select r.from_work_id from work_relations r where r.to_work_id = walk.work_id
  ) n
  where walk.depth < 6 and n.next_id <> all (walk.path)
)
select w.title, walk.depth from walk join works w on w.id = walk.work_id order by walk.depth;
```

アプリではこれを関数 `get_work_franchise(作品ID, 最大深さ)` にまとめています。
`path` の代わりに PostgreSQL 14 以降の `CYCLE` 句（`cycle work_id set is_cycle using path`）でも循環を検出できます。
試しに関係を 1 本足して循環を作り、それでも無限ループにならないことを確かめてみてください。

### 5-9. FULL OUTER JOIN と FILTER: 原作ファンとアニメファンの評価の差

```sql
-- 原作とアニメの両方を評価した人・片方だけの人の平均点
with a as (select user_id, overall_score s from reviews r join works w on w.id = r.work_id
           where w.title = '星降る図書館の司書（TVアニメ）' and r.status = 'published'),
     m as (select user_id, overall_score s from reviews r join works w on w.id = r.work_id
           where w.title = '星降る図書館の司書' and r.status = 'published')
select
  count(*) filter (where a.s is not null and m.s is not null) as both_count,
  round(avg(a.s) filter (where m.s is not null), 2)          as both_anime_avg,
  round(avg(m.s) filter (where a.s is not null), 2)          as both_manga_avg,
  round(avg(a.s) filter (where m.s is null), 2)              as anime_only_avg,
  round(avg(m.s) filter (where a.s is null), 2)              as manga_only_avg
from a full outer join m using (user_id);
```

アプリの `franchise_rating_comparison()` は security invoker なので、`reviews` の RLS がそのまま効き、
閲覧者が見られる公開レビューだけで集計されます（非公開プロフィールのレビューは他人の集計に入りません）。
psql の `postgres` ユーザーは RLS を通らないため、上のクエリでは非公開プロフィール（hina）の分も数えられ、
画面（未ログイン）より「両方を評価」の人数が 1 人多くなります。5-6 の方法で `anon` に切り替えて比べてみてください。

## 6. スキーマを変更する流れ

1. マイグレーションファイルを作る: `npx supabase migration new add_something`
2. 作られた `supabase/migrations/<日時>_add_something.sql` に SQL を書く
3. `npm run db:reset` で DB を作り直して適用（seed も入り直す）
4. `npm run db:types` で TypeScript の型（`src/types/database.ts`）を更新
5. `npm run test:integration` で RLS などが壊れていないか確認

適用済みのマイグレーションは書き換えず、変更は新しいファイルとして追加するのが基本です（本番 DB は差分だけを順に適用するため）。

## 7. バックアップと復元

```bash
# バックアップ（public と auth スキーマのデータ）→ backups/data.sql
npm run db:backup
```

復元（DB を作り直してから流し込む）:

```bash
npx supabase db reset --no-seed
# マイグレーションが入れる初期データと重ならないよう空にする
docker exec -i supabase_db_review-archive psql -U postgres -c \
  "truncate public.categories, public.genres, public.review_aspects, public.ranking_settings cascade;"
docker exec -i supabase_db_review-archive psql -U postgres -v ON_ERROR_STOP=1 --single-transaction < backups/data.sql
```

- バックアップはトリガーを止めた状態（`session_replication_role = replica`）で流し込まれるため、集計や活動履歴が二重に作られることはありません
- アップロード画像（Storage）のファイル本体はこのバックアップに含まれません
- `backups/*.sql` にはパスワードのハッシュなどが含まれるため、git にはコミットしない設定にしています

## 8. 注意

- ユーザー `postgres` / パスワード `postgres` は**ローカル開発専用**です。ポート 54322 は 0.0.0.0（同じネットワークの他の端末）からも接続できるため、カフェなどの共有 Wi-Fi では `npm run db:stop` で止めておくと安全です
- seed のユーザーと作品はすべて架空のデモデータです（作品は `is_sample = true`）
