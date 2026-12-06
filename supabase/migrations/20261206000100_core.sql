-- =============================================================================
-- 01 core: 拡張・列挙型・共通関数・カテゴリ・プロフィール・権限ヘルパー
-- =============================================================================

create extension if not exists pg_trgm with schema extensions;

-- -----------------------------------------------------------------------------
-- 列挙型
-- -----------------------------------------------------------------------------
create type public.user_role as enum ('user', 'admin');
create type public.work_status as enum ('completed', 'ongoing', 'unknown');
-- planned: 未読/未視聴/未プレイ, in_progress: 〜中, completed: 〜済み,
-- on_hold: 中断, replanned: 再鑑賞・再読予定, dropped: 断念
create type public.library_status as enum ('planned', 'in_progress', 'completed', 'on_hold', 'replanned', 'dropped');
create type public.review_status as enum ('draft', 'published', 'private');
create type public.notification_type as enum ('follow', 'review_like', 'review_comment', 'comment_reply', 'system');
create type public.activity_type as enum ('added', 'started', 'progress', 'completed', 'on_hold', 'replanned', 'dropped', 'note');
create type public.report_target as enum ('review', 'comment', 'user', 'work');
create type public.report_status as enum ('open', 'resolved', 'dismissed');

-- -----------------------------------------------------------------------------
-- 共通関数
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 日本時間の日付
create or replace function public.jst_date(p_ts timestamptz)
returns date
language sql
immutable
set search_path = ''
as $$
  select (p_ts at time zone 'Asia/Tokyo')::date;
$$;

-- 日本時間の「年」の開始・終了（[start, end)）
create or replace function public.jst_year_range(p_year int, out range_start timestamptz, out range_end timestamptz)
language sql
immutable
set search_path = ''
as $$
  select make_timestamptz(p_year, 1, 1, 0, 0, 0, 'Asia/Tokyo'),
         make_timestamptz(p_year + 1, 1, 1, 0, 0, 0, 'Asia/Tokyo');
$$;

-- -----------------------------------------------------------------------------
-- categories（漫画・アニメ・映画・ゲーム・小説）
-- 行を追加するだけで新カテゴリ（ドラマ等）に対応できる
-- -----------------------------------------------------------------------------
create table public.categories (
  code          text primary key check (code ~ '^[a-z][a-z0-9_]{1,30}$'),
  name          text not null,
  name_en       text not null,
  -- 進捗の単位（巻・話・時間など）
  progress_unit text,
  -- ライブラリのステータス表示名（カテゴリごとに切り替え）
  status_labels jsonb not null default '{}'::jsonb check (jsonb_typeof(status_labels) = 'object'),
  sort_order    int not null default 0,
  is_active     boolean not null default true
);

insert into public.categories (code, name, name_en, progress_unit, sort_order, status_labels) values
  ('manga', '漫画', 'Manga', '巻', 10,
   '{"planned":"未読","in_progress":"読書中","completed":"読了","on_hold":"中断","replanned":"再読予定","dropped":"断念"}'),
  ('anime', 'アニメ', 'Anime', '話', 20,
   '{"planned":"未視聴","in_progress":"視聴中","completed":"視聴済み","on_hold":"中断","replanned":"再視聴予定","dropped":"断念"}'),
  ('movie', '映画', 'Movie', null, 30,
   '{"planned":"未視聴","in_progress":"視聴中","completed":"視聴済み","on_hold":"中断","replanned":"再鑑賞予定","dropped":"断念"}'),
  ('game', 'ゲーム', 'Game', '時間', 40,
   '{"planned":"未プレイ","in_progress":"プレイ中","completed":"クリア済み","on_hold":"中断","replanned":"再プレイ予定","dropped":"断念"}'),
  ('novel', '小説', 'Novel', 'ページ', 50,
   '{"planned":"未読","in_progress":"読書中","completed":"読了","on_hold":"中断","replanned":"再読予定","dropped":"断念"}');

-- -----------------------------------------------------------------------------
-- profiles
-- -----------------------------------------------------------------------------
create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  username         text not null check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name     text not null check (char_length(display_name) between 1 and 50),
  avatar_url       text check (char_length(avatar_url) <= 1000),
  bio              text check (char_length(bio) <= 500),
  website          text check (char_length(website) <= 200),
  -- false: レビュー・ライブラリ・お気に入りは本人と管理者のみ閲覧可
  is_public        boolean not null default true,
  role             public.user_role not null default 'user',
  suspended_at     timestamptz,
  suspended_reason text check (char_length(suspended_reason) <= 500),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create unique index profiles_username_key on public.profiles (lower(username));
create index profiles_created_at_idx on public.profiles (created_at desc);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- auth.users 作成時にプロフィールを自動作成
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text;
  v_display  text;
begin
  v_username := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
  if v_username !~ '^[a-z0-9_]{3,20}$'
     or exists (select 1 from public.profiles p where lower(p.username) = v_username) then
    v_username := 'user_' || substr(replace(new.id::text, '-', ''), 1, 10);
  end if;

  v_display := nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name',
                                    new.raw_user_meta_data ->> 'full_name',
                                    new.raw_user_meta_data ->> 'name', '')), '');
  insert into public.profiles (id, username, display_name, avatar_url)
  values (new.id, v_username, left(coalesce(v_display, v_username), 50),
          nullif(new.raw_user_meta_data ->> 'avatar_url', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 権限ヘルパー
-- -----------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and suspended_at is null
  );
$$;

-- 書き込み可能なユーザー（ログイン済み・利用停止されていない）
create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and suspended_at is null
  );
$$;

-- 一般ユーザーによる profiles の role / 停止状態の変更を防ぐ（列権限に加えた二重の防御）
create or replace function public.protect_profile_admin_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.role is distinct from old.role
      or new.suspended_at is distinct from old.suspended_at
      or new.suspended_reason is distinct from old.suspended_reason)
     and current_user not in ('postgres', 'supabase_admin', 'service_role')
     and not public.is_admin() then
    raise exception 'permission denied: admin only columns' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_admin_columns
  before update on public.profiles
  for each row execute function public.protect_profile_admin_columns();

-- -----------------------------------------------------------------------------
-- レート制限（不正な連続投稿の防止）
--   直近 p_window の間に p_table へ p_limit 件以上作成していたら拒否する
-- -----------------------------------------------------------------------------
create or replace function public.enforce_rate_limit(p_table text, p_user_column text, p_limit int, p_window interval)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  if (select auth.uid()) is null or public.is_admin() then
    return;
  end if;
  execute format(
    'select count(*) from public.%I where %I = $1 and created_at > now() - $2',
    p_table, p_user_column)
  into v_count
  using (select auth.uid()), p_window;
  if v_count >= p_limit then
    raise exception 'rate limit exceeded' using errcode = 'P0429',
      hint = format('%s 件 / %s を超えています。しばらく待ってから再度お試しください', p_limit, p_window);
  end if;
end;
$$;

revoke execute on function public.enforce_rate_limit(text, text, int, interval) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- RLS: categories / profiles
-- -----------------------------------------------------------------------------
alter table public.categories enable row level security;
alter table public.profiles enable row level security;

create policy "categories are viewable by everyone" on public.categories for select using (true);
create policy "admins manage categories" on public.categories
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ユーザー名・表示名・アバターは表示（作者名など）に必要なため常に参照可能。
-- 自己紹介・Web サイト・停止理由は列権限で直接参照を禁止し、
-- get_profile_details()（公開設定とブロックを確認）経由でのみ取得できる。
-- レビュー等のコンテンツは各テーブルの RLS で can_view_user_content() により制御する。
create policy "profiles are viewable by everyone" on public.profiles for select using (true);
revoke select on public.profiles from anon, authenticated;
grant select (id, username, display_name, avatar_url, is_public, role, suspended_at, created_at, updated_at)
  on public.profiles to anon, authenticated;
create policy "users update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "admins update profiles" on public.profiles
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

revoke update on public.profiles from anon, authenticated;
grant update (username, display_name, avatar_url, bio, website, is_public) on public.profiles to authenticated;

-- -----------------------------------------------------------------------------
-- ブロック・ミュート
--   ブロック: 相手は自分のコンテンツを閲覧・フォロー・いいね・コメントできなくなる
--   ミュート: 自分のフィード・一覧・通知から相手を非表示にする（相手には影響しない）
-- -----------------------------------------------------------------------------
create table public.user_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index user_blocks_blocked_idx on public.user_blocks (blocked_id);

create table public.user_mutes (
  muter_id   uuid not null references public.profiles (id) on delete cascade,
  muted_id   uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (muter_id, muted_id),
  check (muter_id <> muted_id)
);
create index user_mutes_muted_idx on public.user_mutes (muted_id);

alter table public.user_blocks enable row level security;
alter table public.user_mutes enable row level security;

create policy "users see own blocks" on public.user_blocks
  for select to authenticated using (blocker_id = (select auth.uid()) or (select public.is_admin()));
create policy "users block as themselves" on public.user_blocks
  for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy "users unblock as themselves" on public.user_blocks
  for delete to authenticated using (blocker_id = (select auth.uid()));

create policy "users see own mutes" on public.user_mutes
  for select to authenticated using (muter_id = (select auth.uid()));
create policy "users mute as themselves" on public.user_mutes
  for insert to authenticated with check (muter_id = (select auth.uid()));
create policy "users unmute as themselves" on public.user_mutes
  for delete to authenticated using (muter_id = (select auth.uid()));

-- p_owner のコンテンツ（レビュー・ライブラリ等）を現在のユーザーが閲覧できるか
create or replace function public.can_view_user_content(p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_owner = (select auth.uid())
      or public.is_admin()
      or exists (
        select 1 from public.profiles p
        where p.id = p_owner
          and p.is_public
          and p.suspended_at is null
          and not exists (
            select 1 from public.user_blocks b
            where b.blocker_id = p_owner and b.blocked_id = (select auth.uid())
          )
      );
$$;

-- p_a と p_b の間にブロック関係があるか（どちら向きでも）
create or replace function public.is_blocked_between(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_blocks
    where (blocker_id = p_a and blocked_id = p_b) or (blocker_id = p_b and blocked_id = p_a)
  );
$$;

-- 非公開プロフィールの詳細は本人・管理者・（公開時は）全員のみ取得可能
create or replace function public.get_profile_details(p_id uuid)
returns table (bio text, website text, suspended_reason text, can_view boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select case when v.ok then p.bio end,
         case when v.ok then p.website end,
         case when p.id = (select auth.uid()) or public.is_admin() then p.suspended_reason end,
         v.ok
  from public.profiles p
  cross join lateral (select public.can_view_user_content(p.id) as ok) v
  where p.id = p_id;
$$;
