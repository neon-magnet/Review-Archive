-- =============================================================================
-- Review Archive: initial schema
--
-- Overview
--   media_types        ジャンル（漫画・アニメ等）マスタ。行を追加するだけでジャンルを増やせる
--   profiles           auth.users と 1:1 のユーザープロフィール
--   works              作品。ジャンル固有情報は details (jsonb) に保持
--   creators / work_creators   制作者（作者・監督・制作会社など）を役割付きで正規化
--   tags / work_tags            タグ
--   work_stats         作品ごとの集計（トリガーで維持）
--   reviews / review_likes / review_comments
--   follows            フォロー関係
--   library_entries    個人ライブラリ（視聴・読書・プレイ状況）
--   notifications      通知（トリガーで生成）
-- =============================================================================

create extension if not exists pg_trgm with schema extensions;

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------
create type public.work_status as enum ('completed', 'ongoing', 'unknown');
create type public.library_status as enum ('planned', 'in_progress', 'completed', 'on_hold', 'dropped');
create type public.notification_type as enum ('follow', 'review_like', 'review_comment');
create type public.user_role as enum ('user', 'admin');

-- -----------------------------------------------------------------------------
-- Utility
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

-- -----------------------------------------------------------------------------
-- media_types
-- -----------------------------------------------------------------------------
create table public.media_types (
  code        text primary key check (code ~ '^[a-z][a-z0-9_]{1,30}$'),
  name        text not null,
  name_en     text not null,
  -- 進捗の単位（巻・話・時間など）。ライブラリの進捗入力に使用
  progress_unit text,
  sort_order  int  not null default 0,
  is_active   boolean not null default true
);

insert into public.media_types (code, name, name_en, progress_unit, sort_order) values
  ('manga', '漫画',   'Manga', '巻', 10),
  ('anime', 'アニメ', 'Anime', '話', 20),
  ('movie', '映画',   'Movie', null, 30),
  ('game',  'ゲーム', 'Game',  '時間', 40),
  ('novel', '小説',   'Novel', '巻', 50);

-- -----------------------------------------------------------------------------
-- profiles
-- -----------------------------------------------------------------------------
create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  username          text not null check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name      text not null check (char_length(display_name) between 1 and 50),
  bio               text check (char_length(bio) <= 500),
  avatar_url        text,
  website           text check (char_length(website) <= 200),
  is_library_public boolean not null default true,
  role              public.user_role not null default 'user',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create unique index profiles_username_key on public.profiles (lower(username));

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- auth.users 作成時にプロフィールを自動作成する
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

  v_display := nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
  if v_display is null then
    v_display := v_username;
  end if;

  insert into public.profiles (id, username, display_name)
  values (new.id, v_username, left(v_display, 50));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- -----------------------------------------------------------------------------
-- works
-- -----------------------------------------------------------------------------
create table public.works (
  id           uuid primary key default gen_random_uuid(),
  media_type   text not null references public.media_types (code),
  title        text not null check (char_length(title) between 1 and 200),
  aliases      text[] not null default '{}',
  synopsis     text check (char_length(synopsis) <= 5000),
  cover_url    text check (char_length(cover_url) <= 1000),
  release_date date,
  status       public.work_status not null default 'unknown',
  -- ジャンル固有情報（例: 漫画の出版社・巻数、映画の上映時間など）
  details      jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  -- 外部 API の識別子（例: {"tmdb": "123", "anilist": "456"}）
  external_ids jsonb not null default '{}'::jsonb check (jsonb_typeof(external_ids) = 'object'),
  -- 検索用（タイトル・別名・制作者・タグを連結）。トリガーで維持
  search_text  text not null default '',
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index works_media_type_idx on public.works (media_type);
create index works_release_date_idx on public.works (release_date desc nulls last);
create index works_created_at_idx on public.works (created_at desc);
create index works_search_trgm_idx on public.works using gin (search_text extensions.gin_trgm_ops);
create index works_created_by_idx on public.works (created_by);

create or replace function public.can_edit_work(p_work_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.works w
    where w.id = p_work_id
      and (w.created_by = (select auth.uid()) or public.is_admin())
  );
$$;

-- creators -------------------------------------------------------------------
create table public.creators (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 100),
  created_at timestamptz not null default now()
);
create unique index creators_name_key on public.creators (lower(name));

-- role: author / artist / director / studio / publisher / developer / cast / composer / original など
create table public.work_creators (
  work_id    uuid not null references public.works (id) on delete cascade,
  creator_id uuid not null references public.creators (id) on delete cascade,
  role       text not null check (role ~ '^[a-z_]{2,30}$'),
  sort_order int  not null default 0,
  primary key (work_id, creator_id, role)
);
create index work_creators_creator_idx on public.work_creators (creator_id);

-- tags -----------------------------------------------------------------------
create table public.tags (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 30),
  created_at timestamptz not null default now()
);
create unique index tags_name_key on public.tags (lower(name));

create table public.work_tags (
  work_id uuid not null references public.works (id) on delete cascade,
  tag_id  uuid not null references public.tags (id) on delete cascade,
  primary key (work_id, tag_id)
);
create index work_tags_tag_idx on public.work_tags (tag_id);

-- search_text の維持 -----------------------------------------------------------
create or replace function public.refresh_work_search_text(p_work_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.works w
  set search_text = lower(concat_ws(' ',
        w.title,
        array_to_string(w.aliases, ' '),
        (select string_agg(c.name, ' ')
           from public.work_creators wc join public.creators c on c.id = wc.creator_id
          where wc.work_id = w.id),
        (select string_agg(t.name, ' ')
           from public.work_tags wt join public.tags t on t.id = wt.tag_id
          where wt.work_id = w.id)))
  where w.id = p_work_id;
$$;

create or replace function public.works_search_text_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT'
     or new.title is distinct from old.title
     or new.aliases is distinct from old.aliases then
    perform public.refresh_work_search_text(new.id);
  end if;
  return null;
end;
$$;

create trigger works_search_text
  after insert or update of title, aliases on public.works
  for each row execute function public.works_search_text_trigger();

create or replace function public.work_relations_search_text_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform public.refresh_work_search_text(old.work_id);
  else
    perform public.refresh_work_search_text(new.work_id);
  end if;
  return null;
end;
$$;

create trigger work_creators_search_text
  after insert or delete on public.work_creators
  for each row execute function public.work_relations_search_text_trigger();
create trigger work_tags_search_text
  after insert or delete on public.work_tags
  for each row execute function public.work_relations_search_text_trigger();

-- -----------------------------------------------------------------------------
-- work_stats: 作品の集計値（レビュー数・平均評価・ライブラリ登録数）
-- -----------------------------------------------------------------------------
create table public.work_stats (
  work_id        uuid primary key references public.works (id) on delete cascade,
  review_count   int not null default 0,
  rating_sum     int not null default 0,
  rating_avg     numeric(4, 2),
  library_count  int not null default 0,
  favorite_count int not null default 0,
  updated_at     timestamptz not null default now()
);
create index work_stats_rating_idx on public.work_stats (rating_avg desc nulls last);
create index work_stats_library_idx on public.work_stats (library_count desc);

create or replace function public.works_create_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.work_stats (work_id) values (new.id) on conflict do nothing;
  return null;
end;
$$;

create trigger works_create_stats
  after insert on public.works
  for each row execute function public.works_create_stats();

-- -----------------------------------------------------------------------------
-- reviews
-- -----------------------------------------------------------------------------
create table public.reviews (
  id           uuid primary key default gen_random_uuid(),
  work_id      uuid not null references public.works (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  -- 10段階評価（UI では 0.5 刻みの星5つで表示）
  rating       smallint not null check (rating between 1 and 10),
  title        text check (char_length(title) <= 100),
  body         text not null default '' check (char_length(body) <= 10000),
  has_spoilers boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (work_id, user_id)
);
create index reviews_user_idx on public.reviews (user_id, created_at desc);
create index reviews_work_idx on public.reviews (work_id, created_at desc);
create index reviews_created_at_idx on public.reviews (created_at desc);

create trigger reviews_set_updated_at
  before update on public.reviews
  for each row execute function public.set_updated_at();

create or replace function public.reviews_after_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform public.refresh_work_stats(old.work_id);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform public.refresh_work_stats(new.work_id);
  end if;
  return null;
end;
$$;

create trigger reviews_after_change
  after insert or update of rating, work_id or delete on public.reviews
  for each row execute function public.reviews_after_change();

-- レビュー投稿時、ライブラリ未登録なら「完了」で登録する
create or replace function public.reviews_add_to_library()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.library_entries (user_id, work_id, status, finished_on)
  values (new.user_id, new.work_id, 'completed', current_date)
  on conflict (user_id, work_id) do nothing;
  return null;
end;
$$;

-- review_likes ---------------------------------------------------------------
create table public.review_likes (
  review_id  uuid not null references public.reviews (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (review_id, user_id)
);
create index review_likes_user_idx on public.review_likes (user_id);

-- review_comments --------------------------------------------------------------
create table public.review_comments (
  id         uuid primary key default gen_random_uuid(),
  review_id  uuid not null references public.reviews (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index review_comments_review_idx on public.review_comments (review_id, created_at);
create index review_comments_user_idx on public.review_comments (user_id);

create trigger review_comments_set_updated_at
  before update on public.review_comments
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- follows
-- -----------------------------------------------------------------------------
create table public.follows (
  follower_id  uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index follows_following_idx on public.follows (following_id);

-- -----------------------------------------------------------------------------
-- library_entries
-- -----------------------------------------------------------------------------
create table public.library_entries (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  work_id     uuid not null references public.works (id) on delete cascade,
  status      public.library_status not null default 'planned',
  progress    int check (progress >= 0 and progress <= 100000),
  is_favorite boolean not null default false,
  started_on  date,
  finished_on date,
  note        text check (char_length(note) <= 1000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (user_id, work_id),
  check (finished_on is null or started_on is null or finished_on >= started_on)
);
create index library_entries_work_idx on public.library_entries (work_id);
create index library_entries_user_status_idx on public.library_entries (user_id, status, updated_at desc);

create trigger library_entries_set_updated_at
  before update on public.library_entries
  for each row execute function public.set_updated_at();

create or replace function public.refresh_work_stats(p_work_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.work_stats s
  set review_count   = r.cnt,
      rating_sum     = r.total,
      rating_avg     = case when r.cnt > 0 then round(r.total::numeric / r.cnt, 2) end,
      library_count  = l.cnt,
      favorite_count = l.fav,
      updated_at     = now()
  from
    (select count(*)::int as cnt, coalesce(sum(rating), 0)::int as total
       from public.reviews where work_id = p_work_id) r,
    (select count(*)::int as cnt, (count(*) filter (where is_favorite))::int as fav
       from public.library_entries where work_id = p_work_id) l
  where s.work_id = p_work_id;
$$;

create or replace function public.library_after_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform public.refresh_work_stats(old.work_id);
  end if;
  if tg_op = 'INSERT' or (tg_op = 'UPDATE' and new.work_id is distinct from old.work_id) then
    perform public.refresh_work_stats(new.work_id);
  end if;
  return null;
end;
$$;

create trigger library_after_change
  after insert or update of is_favorite, work_id or delete on public.library_entries
  for each row execute function public.library_after_change();

create trigger reviews_add_to_library
  after insert on public.reviews
  for each row execute function public.reviews_add_to_library();

-- -----------------------------------------------------------------------------
-- notifications
-- -----------------------------------------------------------------------------
create table public.notifications (
  id           uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  actor_id     uuid not null references public.profiles (id) on delete cascade,
  type         public.notification_type not null,
  review_id    uuid references public.reviews (id) on delete cascade,
  comment_id   uuid references public.review_comments (id) on delete cascade,
  is_read      boolean not null default false,
  created_at   timestamptz not null default now()
);
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index notifications_unread_idx on public.notifications (recipient_id) where not is_read;
create index notifications_actor_idx on public.notifications (actor_id);
create index notifications_review_idx on public.notifications (review_id);
create index notifications_comment_idx on public.notifications (comment_id);

create or replace function public.notify_on_follow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (recipient_id, actor_id, type)
  values (new.following_id, new.follower_id, 'follow');
  return null;
end;
$$;

create trigger follows_notify
  after insert on public.follows
  for each row execute function public.notify_on_follow();

create or replace function public.notify_on_review_like()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author uuid;
begin
  select user_id into v_author from public.reviews where id = new.review_id;
  if v_author is not null and v_author <> new.user_id then
    insert into public.notifications (recipient_id, actor_id, type, review_id)
    values (v_author, new.user_id, 'review_like', new.review_id);
  end if;
  return null;
end;
$$;

create trigger review_likes_notify
  after insert on public.review_likes
  for each row execute function public.notify_on_review_like();

create or replace function public.notify_on_review_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author uuid;
begin
  select user_id into v_author from public.reviews where id = new.review_id;
  if v_author is not null and v_author <> new.user_id then
    insert into public.notifications (recipient_id, actor_id, type, review_id, comment_id)
    values (v_author, new.user_id, 'review_comment', new.review_id, new.id);
  end if;
  return null;
end;
$$;

create trigger review_comments_notify
  after insert on public.review_comments
  for each row execute function public.notify_on_review_comment();

-- -----------------------------------------------------------------------------
-- Views
-- -----------------------------------------------------------------------------
-- 作品 + 集計値。security_invoker により RLS は呼び出しユーザーで評価される
create view public.works_with_stats
with (security_invoker = true) as
select
  w.*,
  coalesce(s.review_count, 0)   as review_count,
  s.rating_avg                  as rating_avg,
  coalesce(s.library_count, 0)  as library_count,
  coalesce(s.favorite_count, 0) as favorite_count
from public.works w
left join public.work_stats s on s.work_id = w.id;

-- -----------------------------------------------------------------------------
-- RPC
-- -----------------------------------------------------------------------------

-- 作品を（制作者・タグごと）作成/更新する。トランザクションで一括処理
-- p_work:     { media_type, title, aliases[], synopsis, cover_url, release_date, status, details{}, external_ids{} }
-- p_creators: [{ name, role }]
-- p_tags:     ["SF", "ファンタジー"]
create or replace function public.save_work(
  p_work_id  uuid,
  p_work     jsonb,
  p_creators jsonb default '[]'::jsonb,
  p_tags     text[] default '{}'
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id         uuid;
  v_creator    jsonb;
  v_creator_id uuid;
  v_tag        text;
  v_tag_id     uuid;
  v_order      int := 0;
begin
  if (select auth.uid()) is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  if p_work_id is null then
    insert into public.works (media_type, title, aliases, synopsis, cover_url, release_date,
                              status, details, external_ids, created_by)
    values (
      p_work ->> 'media_type',
      p_work ->> 'title',
      coalesce(array(select jsonb_array_elements_text(p_work -> 'aliases')), '{}'),
      nullif(p_work ->> 'synopsis', ''),
      nullif(p_work ->> 'cover_url', ''),
      nullif(p_work ->> 'release_date', '')::date,
      coalesce(nullif(p_work ->> 'status', ''), 'unknown')::public.work_status,
      coalesce(p_work -> 'details', '{}'::jsonb),
      coalesce(p_work -> 'external_ids', '{}'::jsonb),
      (select auth.uid())
    )
    returning id into v_id;
  else
    if not public.can_edit_work(p_work_id) then
      raise exception 'permission denied for work %', p_work_id using errcode = '42501';
    end if;

    update public.works set
      media_type   = p_work ->> 'media_type',
      title        = p_work ->> 'title',
      aliases      = coalesce(array(select jsonb_array_elements_text(p_work -> 'aliases')), '{}'),
      synopsis     = nullif(p_work ->> 'synopsis', ''),
      cover_url    = nullif(p_work ->> 'cover_url', ''),
      release_date = nullif(p_work ->> 'release_date', '')::date,
      status       = coalesce(nullif(p_work ->> 'status', ''), 'unknown')::public.work_status,
      details      = coalesce(p_work -> 'details', '{}'::jsonb),
      external_ids = coalesce(p_work -> 'external_ids', '{}'::jsonb),
      updated_at   = now()
    where id = p_work_id
    returning id into v_id;

    delete from public.work_creators where work_id = v_id;
    delete from public.work_tags where work_id = v_id;
  end if;

  for v_creator in select * from jsonb_array_elements(coalesce(p_creators, '[]'::jsonb)) loop
    continue when nullif(trim(v_creator ->> 'name'), '') is null;
    select id into v_creator_id from public.creators where lower(name) = lower(trim(v_creator ->> 'name'));
    if v_creator_id is null then
      insert into public.creators (name) values (trim(v_creator ->> 'name')) returning id into v_creator_id;
    end if;
    insert into public.work_creators (work_id, creator_id, role, sort_order)
    values (v_id, v_creator_id, v_creator ->> 'role', v_order)
    on conflict do nothing;
    v_order := v_order + 1;
    v_creator_id := null;
  end loop;

  foreach v_tag in array coalesce(p_tags, '{}') loop
    continue when nullif(trim(v_tag), '') is null;
    select id into v_tag_id from public.tags where lower(name) = lower(trim(v_tag));
    if v_tag_id is null then
      insert into public.tags (name) values (trim(v_tag)) returning id into v_tag_id;
    end if;
    insert into public.work_tags (work_id, tag_id) values (v_id, v_tag_id) on conflict do nothing;
    v_tag_id := null;
  end loop;

  return v_id;
end;
$$;

-- ランキング。ベイズ平均（IMDb 方式）で少数レビューの作品が上位に来すぎないよう補正
--   score = (v / (v + m)) * R + (m / (v + m)) * C
--   v: レビュー数, R: 平均, m: 最低レビュー数, C: 対象全体の平均
-- p_sort: 'score' | 'rating' | 'popular'（期間内のレビュー数）
create or replace function public.get_rankings(
  p_media_type  text default null,
  p_since       timestamptz default null,
  p_min_reviews int default 1,
  p_sort        text default 'score',
  p_limit       int default 50
)
returns table (
  work_id      uuid,
  review_count int,
  avg_rating   numeric,
  score        numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with base as (
    select r.work_id, r.rating
    from public.reviews r
    join public.works w on w.id = r.work_id
    where (p_media_type is null or w.media_type = p_media_type)
      and (p_since is null or r.created_at >= p_since)
  ),
  global as (
    select coalesce(avg(rating), 0)::numeric as c from base
  ),
  agg as (
    select work_id, count(*)::int as v, avg(rating)::numeric as r
    from base
    group by work_id
  )
  select
    a.work_id,
    a.v,
    round(a.r, 2),
    round((a.v::numeric / (a.v + greatest(p_min_reviews, 1))) * a.r
        + (greatest(p_min_reviews, 1)::numeric / (a.v + greatest(p_min_reviews, 1))) * g.c, 3)
  from agg a cross join global g
  where a.v >= greatest(p_min_reviews, 1)
  order by
    case when p_sort = 'popular' then a.v end desc nulls last,
    case when p_sort = 'rating'  then a.r end desc nulls last,
    case when p_sort not in ('popular', 'rating') then
      (a.v::numeric / (a.v + greatest(p_min_reviews, 1))) * a.r
        + (greatest(p_min_reviews, 1)::numeric / (a.v + greatest(p_min_reviews, 1))) * g.c
    end desc nulls last,
    a.v desc,
    a.work_id
  limit least(greatest(p_limit, 1), 100);
$$;

-- 作品の評価分布（1〜10 の各段階の件数）
create or replace function public.get_rating_distribution(p_work_id uuid)
returns table (rating int, count int)
language sql
stable
security invoker
set search_path = ''
as $$
  select g.rating, coalesce(count(r.id), 0)::int
  from generate_series(1, 10) as g(rating)
  left join public.reviews r on r.work_id = p_work_id and r.rating = g.rating
  group by g.rating
  order by g.rating;
$$;

-- ユーザーの統計（RLS が適用されるため非公開ライブラリは本人以外には集計されない）
create or replace function public.get_user_stats(p_user_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'review_count', (select count(*) from public.reviews where user_id = p_user_id),
    'avg_rating', (select round(avg(rating)::numeric, 2) from public.reviews where user_id = p_user_id),
    'library_count', (select count(*) from public.library_entries where user_id = p_user_id),
    'favorite_count', (select count(*) from public.library_entries where user_id = p_user_id and is_favorite),
    'by_media_type', coalesce((
      select jsonb_agg(jsonb_build_object(
               'media_type', x.media_type, 'total', x.total, 'completed', x.completed,
               'reviews', x.reviews) order by x.total desc)
      from (
        select w.media_type,
               count(*)::int as total,
               (count(*) filter (where le.status = 'completed'))::int as completed,
               (select count(*)::int from public.reviews r
                  join public.works w2 on w2.id = r.work_id
                 where r.user_id = p_user_id and w2.media_type = w.media_type) as reviews
        from public.library_entries le
        join public.works w on w.id = le.work_id
        where le.user_id = p_user_id
        group by w.media_type
      ) x), '[]'::jsonb),
    'by_status', coalesce((
      select jsonb_object_agg(status, cnt)
      from (select status, count(*)::int as cnt from public.library_entries
             where user_id = p_user_id group by status) s), '{}'::jsonb),
    'rating_distribution', (
      select jsonb_agg(jsonb_build_object('rating', g.rating, 'count', coalesce(c.cnt, 0)) order by g.rating)
      from generate_series(1, 10) g(rating)
      left join (select rating, count(*)::int as cnt from public.reviews
                  where user_id = p_user_id group by rating) c on c.rating = g.rating),
    'monthly_reviews', coalesce((
      select jsonb_agg(jsonb_build_object('month', m.month, 'count', m.cnt) order by m.month)
      from (select to_char(date_trunc('month', created_at), 'YYYY-MM') as month, count(*)::int as cnt
              from public.reviews
             where user_id = p_user_id and created_at >= date_trunc('month', now()) - interval '11 months'
             group by 1) m), '[]'::jsonb),
    'monthly_completed', coalesce((
      select jsonb_agg(jsonb_build_object('month', m.month, 'count', m.cnt) order by m.month)
      from (select to_char(date_trunc('month', coalesce(finished_on::timestamptz, updated_at)), 'YYYY-MM') as month,
                   count(*)::int as cnt
              from public.library_entries
             where user_id = p_user_id and status = 'completed'
               and coalesce(finished_on::timestamptz, updated_at) >= date_trunc('month', now()) - interval '11 months'
             group by 1) m), '[]'::jsonb),
    'top_tags', coalesce((
      select jsonb_agg(jsonb_build_object('name', t.name, 'count', t.cnt) order by t.cnt desc, t.name)
      from (select tg.name, count(*)::int as cnt
              from public.library_entries le
              join public.work_tags wt on wt.work_id = le.work_id
              join public.tags tg on tg.id = wt.tag_id
             where le.user_id = p_user_id
             group by tg.name
             order by cnt desc, tg.name
             limit 10) t), '[]'::jsonb)
  );
$$;

-- よく使われるタグ
create or replace function public.get_popular_tags(p_limit int default 20)
returns table (id uuid, name text, work_count int)
language sql
stable
security invoker
set search_path = ''
as $$
  select t.id, t.name, count(wt.work_id)::int
  from public.tags t
  join public.work_tags wt on wt.tag_id = t.id
  group by t.id, t.name
  order by count(wt.work_id) desc, t.name
  limit least(greatest(p_limit, 1), 100);
$$;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.media_types     enable row level security;
alter table public.profiles        enable row level security;
alter table public.works           enable row level security;
alter table public.creators        enable row level security;
alter table public.work_creators   enable row level security;
alter table public.tags            enable row level security;
alter table public.work_tags       enable row level security;
alter table public.work_stats      enable row level security;
alter table public.reviews         enable row level security;
alter table public.review_likes    enable row level security;
alter table public.review_comments enable row level security;
alter table public.follows         enable row level security;
alter table public.library_entries enable row level security;
alter table public.notifications   enable row level security;

-- media_types: 全員参照可（編集は管理者のみ）
create policy "media_types are viewable by everyone" on public.media_types
  for select using (true);
create policy "admins manage media_types" on public.media_types
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- profiles
create policy "profiles are viewable by everyone" on public.profiles
  for select using (true);
create policy "users update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- role は本人でも変更不可（列権限で制御）
revoke update on public.profiles from anon, authenticated;
grant update (username, display_name, bio, avatar_url, website, is_library_public)
  on public.profiles to authenticated;

-- works
create policy "works are viewable by everyone" on public.works
  for select using (true);
create policy "authenticated users create works" on public.works
  for insert to authenticated with check (created_by = (select auth.uid()));
create policy "owners or admins update works" on public.works
  for update to authenticated
  using (created_by = (select auth.uid()) or (select public.is_admin()))
  with check (created_by = (select auth.uid()) or (select public.is_admin()));
create policy "owners or admins delete works" on public.works
  for delete to authenticated
  using (created_by = (select auth.uid()) or (select public.is_admin()));
-- created_by / search_text はクライアントから変更不可
revoke update on public.works from anon, authenticated;
grant update (media_type, title, aliases, synopsis, cover_url, release_date, status,
              details, external_ids, updated_at)
  on public.works to authenticated;

-- creators / tags
create policy "creators are viewable by everyone" on public.creators for select using (true);
create policy "authenticated users create creators" on public.creators
  for insert to authenticated with check (true);
create policy "tags are viewable by everyone" on public.tags for select using (true);
create policy "authenticated users create tags" on public.tags
  for insert to authenticated with check (true);

-- work_creators / work_tags
create policy "work_creators are viewable by everyone" on public.work_creators for select using (true);
create policy "editors insert work_creators" on public.work_creators
  for insert to authenticated with check (public.can_edit_work(work_id));
create policy "editors delete work_creators" on public.work_creators
  for delete to authenticated using (public.can_edit_work(work_id));
create policy "work_tags are viewable by everyone" on public.work_tags for select using (true);
create policy "editors insert work_tags" on public.work_tags
  for insert to authenticated with check (public.can_edit_work(work_id));
create policy "editors delete work_tags" on public.work_tags
  for delete to authenticated using (public.can_edit_work(work_id));

-- work_stats: 参照のみ（更新はトリガー）
create policy "work_stats are viewable by everyone" on public.work_stats for select using (true);

-- reviews
create policy "reviews are viewable by everyone" on public.reviews for select using (true);
create policy "users create own reviews" on public.reviews
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "users update own reviews" on public.reviews
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "users or admins delete reviews" on public.reviews
  for delete to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

-- review_likes
create policy "likes are viewable by everyone" on public.review_likes for select using (true);
create policy "users like as themselves" on public.review_likes
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "users remove own likes" on public.review_likes
  for delete to authenticated using (user_id = (select auth.uid()));

-- review_comments
create policy "comments are viewable by everyone" on public.review_comments for select using (true);
create policy "users comment as themselves" on public.review_comments
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "users update own comments" on public.review_comments
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "authors, review owners or admins delete comments" on public.review_comments
  for delete to authenticated using (
    user_id = (select auth.uid())
    or exists (select 1 from public.reviews r where r.id = review_id and r.user_id = (select auth.uid()))
    or (select public.is_admin())
  );

-- follows
create policy "follows are viewable by everyone" on public.follows for select using (true);
create policy "users follow as themselves" on public.follows
  for insert to authenticated with check (follower_id = (select auth.uid()));
create policy "users unfollow as themselves" on public.follows
  for delete to authenticated using (follower_id = (select auth.uid()));

-- library_entries: 本人、またはライブラリ公開ユーザーのものは参照可
create policy "library visible to owner or when public" on public.library_entries
  for select using (
    user_id = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = user_id and p.is_library_public)
  );
create policy "users insert own library" on public.library_entries
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "users update own library" on public.library_entries
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "users delete own library" on public.library_entries
  for delete to authenticated using (user_id = (select auth.uid()));

-- notifications: 本人のみ
create policy "users read own notifications" on public.notifications
  for select to authenticated using (recipient_id = (select auth.uid()));
create policy "users update own notifications" on public.notifications
  for update to authenticated
  using (recipient_id = (select auth.uid())) with check (recipient_id = (select auth.uid()));
create policy "users delete own notifications" on public.notifications
  for delete to authenticated using (recipient_id = (select auth.uid()));
revoke update on public.notifications from anon, authenticated;
grant update (is_read) on public.notifications to authenticated;

-- 内部用関数は直接呼び出せないようにする
revoke execute on function public.refresh_work_stats(uuid) from public, anon, authenticated;
revoke execute on function public.refresh_work_search_text(uuid) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.save_work(uuid, jsonb, jsonb, text[]) from public, anon;

-- -----------------------------------------------------------------------------
-- Storage: avatars / covers（公開読み取り、各ユーザーは自分のフォルダにのみ書き込み可）
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/gif']),
  ('covers',  'covers',  true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "public read for avatars and covers" on storage.objects
  for select using (bucket_id in ('avatars', 'covers'));
create policy "users upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('avatars', 'covers')
              and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "users update own files" on storage.objects
  for update to authenticated
  using (bucket_id in ('avatars', 'covers') and owner_id = (select auth.uid())::text)
  with check (bucket_id in ('avatars', 'covers')
              and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "users delete own files" on storage.objects
  for delete to authenticated
  using (bucket_id in ('avatars', 'covers') and owner_id = (select auth.uid())::text);
