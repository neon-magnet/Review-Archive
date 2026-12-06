-- =============================================================================
-- 02 works: 作品・ジャンル・タグ・制作者・集計
-- =============================================================================

-- -----------------------------------------------------------------------------
-- genres（内容ジャンル: SF・ファンタジー等。管理者が管理するマスタ）
-- -----------------------------------------------------------------------------
create table public.genres (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 30),
  slug       text not null unique check (slug ~ '^[a-z0-9-]{1,40}$'),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create unique index genres_name_key on public.genres (lower(name));

insert into public.genres (name, slug, sort_order) values
  ('アクション', 'action', 10), ('アドベンチャー', 'adventure', 20), ('コメディ', 'comedy', 30),
  ('ドラマ', 'drama', 40), ('ファンタジー', 'fantasy', 50), ('SF', 'sci-fi', 60),
  ('ミステリー', 'mystery', 70), ('サスペンス', 'suspense', 80), ('ホラー', 'horror', 90),
  ('ロマンス', 'romance', 100), ('日常', 'slice-of-life', 110), ('スポーツ', 'sports', 120),
  ('音楽', 'music', 130), ('歴史', 'history', 140), ('ドキュメンタリー', 'documentary', 150),
  ('RPG', 'rpg', 160), ('シミュレーション', 'simulation', 170), ('パズル', 'puzzle', 180);

-- -----------------------------------------------------------------------------
-- tags（自由入力。作品・レビューで共用）
-- -----------------------------------------------------------------------------
create table public.tags (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 30),
  -- 表記ゆれ吸収用の正規化名（小文字・空白除去）
  slug       text not null unique check (char_length(slug) between 1 and 60),
  created_at timestamptz not null default now()
);

create or replace function public.tag_slug(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(regexp_replace(trim(p_name), '\s+', '-', 'g'));
$$;

-- タグ名から ID を取得（無ければ作成）
create or replace function public.ensure_tag(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_name text := trim(p_name);
begin
  if v_name is null or v_name = '' then
    return null;
  end if;
  select id into v_id from public.tags where slug = public.tag_slug(v_name);
  if v_id is null then
    insert into public.tags (name, slug) values (left(v_name, 30), public.tag_slug(left(v_name, 30)))
    on conflict (slug) do update set slug = excluded.slug
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- creators（作者・監督・制作会社など）
-- -----------------------------------------------------------------------------
create table public.creators (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 100),
  created_at timestamptz not null default now()
);
create unique index creators_name_key on public.creators (lower(name));
create index creators_name_trgm_idx on public.creators using gin (lower(name) extensions.gin_trgm_ops);

-- -----------------------------------------------------------------------------
-- works
-- -----------------------------------------------------------------------------
create table public.works (
  id              uuid primary key default gen_random_uuid(),
  category        text not null references public.categories (code),
  title           text not null check (char_length(title) between 1 and 200),
  original_title  text check (char_length(original_title) <= 200),
  -- 英語名・旧題・別表記
  aliases         text[] not null default '{}' check (cardinality(aliases) <= 20),
  description     text check (char_length(description) <= 5000),
  cover_image_url text check (char_length(cover_image_url) <= 1000 and cover_image_url ~ '^https?://'),
  release_date    date,
  status          public.work_status not null default 'unknown',
  -- カテゴリ固有情報（漫画の出版社・巻数、映画の上映時間など）
  metadata        jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  -- 外部 API からの取り込み元。ユーザーが手動登録した作品は null
  external_source text check (external_source in ('tmdb', 'anilist', 'google_books', 'rawg')),
  external_id     text check (char_length(external_id) <= 100),
  external_url    text check (char_length(external_url) <= 1000),
  -- 取り込み時点の外部データ（ユーザーが編集した値とは別に保持）
  external_data   jsonb,
  imported_at     timestamptz,
  -- 開発用シードデータの印（本番データと区別する）
  is_sample       boolean not null default false,
  search_text     text not null default '',
  created_by      uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check ((external_source is null) = (external_id is null))
);
-- 同じ外部作品の重複登録を防ぐ
create unique index works_external_key on public.works (external_source, external_id) where external_source is not null;
create index works_category_idx on public.works (category);
create index works_release_date_idx on public.works (release_date desc nulls last);
create index works_created_at_idx on public.works (created_at desc);
create index works_created_by_idx on public.works (created_by);
create index works_search_trgm_idx on public.works using gin (search_text extensions.gin_trgm_ops);
create index works_title_trgm_idx on public.works using gin (lower(title) extensions.gin_trgm_ops);

create trigger works_set_updated_at
  before update on public.works
  for each row execute function public.set_updated_at();

create or replace function public.can_edit_work(p_work_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_active_user() and exists (
    select 1 from public.works w
    where w.id = p_work_id
      and (w.created_by = (select auth.uid()) or public.is_admin())
  );
$$;

create table public.work_creators (
  work_id    uuid not null references public.works (id) on delete cascade,
  creator_id uuid not null references public.creators (id) on delete cascade,
  -- author / artist / original / director / studio / writer / composer / cast / developer / publisher
  role       text not null check (role ~ '^[a-z_]{2,30}$'),
  sort_order int not null default 0,
  primary key (work_id, creator_id, role)
);
create index work_creators_creator_idx on public.work_creators (creator_id);

create table public.work_genres (
  work_id  uuid not null references public.works (id) on delete cascade,
  genre_id uuid not null references public.genres (id) on delete cascade,
  primary key (work_id, genre_id)
);
create index work_genres_genre_idx on public.work_genres (genre_id);

create table public.work_tags (
  work_id uuid not null references public.works (id) on delete cascade,
  tag_id  uuid not null references public.tags (id) on delete cascade,
  primary key (work_id, tag_id)
);
create index work_tags_tag_idx on public.work_tags (tag_id);

-- -----------------------------------------------------------------------------
-- 検索用テキスト（タイトル・原題・別名・制作者・ジャンル・タグ）
-- -----------------------------------------------------------------------------
create or replace function public.refresh_work_search_text(p_work_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.works w
  set search_text = lower(concat_ws(' ',
        w.title, w.original_title, array_to_string(w.aliases, ' '),
        (select string_agg(c.name, ' ') from public.work_creators wc
           join public.creators c on c.id = wc.creator_id where wc.work_id = w.id),
        (select string_agg(g.name, ' ') from public.work_genres wg
           join public.genres g on g.id = wg.genre_id where wg.work_id = w.id),
        (select string_agg(t.name, ' ') from public.work_tags wt
           join public.tags t on t.id = wt.tag_id where wt.work_id = w.id)))
  where w.id = p_work_id;
$$;

create or replace function public.works_search_text_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.refresh_work_search_text(new.id);
  return null;
end;
$$;

create trigger works_search_text
  after insert or update of title, original_title, aliases on public.works
  for each row execute function public.works_search_text_trigger();

create or replace function public.work_relations_search_text_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.refresh_work_search_text(case when tg_op = 'DELETE' then old.work_id else new.work_id end);
  return null;
end;
$$;

create trigger work_creators_search_text after insert or delete on public.work_creators
  for each row execute function public.work_relations_search_text_trigger();
create trigger work_genres_search_text after insert or delete on public.work_genres
  for each row execute function public.work_relations_search_text_trigger();
create trigger work_tags_search_text after insert or delete on public.work_tags
  for each row execute function public.work_relations_search_text_trigger();

-- -----------------------------------------------------------------------------
-- work_stats（トリガーで維持。レビュー・ライブラリの各マイグレーションで更新）
-- -----------------------------------------------------------------------------
create table public.work_stats (
  work_id         uuid primary key references public.works (id) on delete cascade,
  review_count    int not null default 0,
  score_sum       int not null default 0,
  score_avg       numeric(4, 2),
  library_count   int not null default 0,
  completed_count int not null default 0,
  favorite_count  int not null default 0,
  updated_at      timestamptz not null default now()
);
create index work_stats_score_idx on public.work_stats (score_avg desc nulls last);
create index work_stats_library_idx on public.work_stats (library_count desc);
create index work_stats_review_idx on public.work_stats (review_count desc);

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
-- RLS
-- -----------------------------------------------------------------------------
alter table public.genres enable row level security;
alter table public.tags enable row level security;
alter table public.creators enable row level security;
alter table public.works enable row level security;
alter table public.work_creators enable row level security;
alter table public.work_genres enable row level security;
alter table public.work_tags enable row level security;
alter table public.work_stats enable row level security;

create policy "genres are viewable by everyone" on public.genres for select using (true);
create policy "admins manage genres" on public.genres
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "tags are viewable by everyone" on public.tags for select using (true);
create policy "admins update tags" on public.tags
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins delete tags" on public.tags
  for delete to authenticated using ((select public.is_admin()));
-- タグの作成は ensure_tag() 経由のみ

create policy "creators are viewable by everyone" on public.creators for select using (true);
create policy "active users create creators" on public.creators
  for insert to authenticated with check ((select public.is_active_user()));

create policy "works are viewable by everyone" on public.works for select using (true);
create policy "active users create works" on public.works
  for insert to authenticated
  with check (created_by = (select auth.uid()) and (select public.is_active_user()) and not is_sample);
create policy "owners or admins update works" on public.works
  for update to authenticated
  using (public.can_edit_work(id)) with check (public.can_edit_work(id));
create policy "owners or admins delete works" on public.works
  for delete to authenticated using (public.can_edit_work(id));

-- 取り込み元・作成者・検索用テキストはクライアントから変更不可
revoke update on public.works from anon, authenticated;
grant update (category, title, original_title, aliases, description, cover_image_url, release_date,
              status, metadata) on public.works to authenticated;

create policy "work_creators are viewable by everyone" on public.work_creators for select using (true);
create policy "editors manage work_creators" on public.work_creators
  for all to authenticated using (public.can_edit_work(work_id)) with check (public.can_edit_work(work_id));
create policy "work_genres are viewable by everyone" on public.work_genres for select using (true);
create policy "editors manage work_genres" on public.work_genres
  for all to authenticated using (public.can_edit_work(work_id)) with check (public.can_edit_work(work_id));
create policy "work_tags are viewable by everyone" on public.work_tags for select using (true);
create policy "editors manage work_tags" on public.work_tags
  for all to authenticated using (public.can_edit_work(work_id)) with check (public.can_edit_work(work_id));

create policy "work_stats are viewable by everyone" on public.work_stats for select using (true);

-- -----------------------------------------------------------------------------
-- RPC: 作品の作成・更新（制作者・ジャンル・タグごと 1 トランザクションで保存）
--   p_work: { category, title, original_title, aliases[], description, cover_image_url,
--             release_date, status, metadata{} }
--   p_external: { source, id, url, data{} }  … 新規作成時のみ有効
--   p_creators: [{ name, role }], p_genre_ids: uuid[], p_tags: text[]
-- -----------------------------------------------------------------------------
create or replace function public.save_work(
  p_work_id   uuid,
  p_work      jsonb,
  p_creators  jsonb default '[]'::jsonb,
  p_genre_ids uuid[] default '{}',
  p_tags      text[] default '{}',
  p_external  jsonb default null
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
  v_order      int := 0;
begin
  if not public.is_active_user() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if p_work_id is null then
    -- 同じ外部作品が既にあればそれを返す（重複登録防止）
    if p_external is not null and p_external ->> 'source' is not null then
      select id into v_id from public.works
       where external_source = p_external ->> 'source' and external_id = p_external ->> 'id';
      if v_id is not null then
        return v_id;
      end if;
    end if;

    insert into public.works (category, title, original_title, aliases, description, cover_image_url,
                              release_date, status, metadata, created_by)
    values (
      p_work ->> 'category',
      p_work ->> 'title',
      nullif(p_work ->> 'original_title', ''),
      coalesce(array(select jsonb_array_elements_text(p_work -> 'aliases')), '{}'),
      nullif(p_work ->> 'description', ''),
      nullif(p_work ->> 'cover_image_url', ''),
      nullif(p_work ->> 'release_date', '')::date,
      coalesce(nullif(p_work ->> 'status', ''), 'unknown')::public.work_status,
      coalesce(p_work -> 'metadata', '{}'::jsonb),
      (select auth.uid())
    )
    returning id into v_id;

    if p_external is not null and p_external ->> 'source' is not null then
      -- 取り込み元の情報は列権限で保護されているため definer 関数で設定する
      perform public.set_work_external(v_id, p_external);
    end if;
  else
    if not public.can_edit_work(p_work_id) then
      raise exception 'permission denied for work %', p_work_id using errcode = '42501';
    end if;
    update public.works set
      category        = p_work ->> 'category',
      title           = p_work ->> 'title',
      original_title  = nullif(p_work ->> 'original_title', ''),
      aliases         = coalesce(array(select jsonb_array_elements_text(p_work -> 'aliases')), '{}'),
      description     = nullif(p_work ->> 'description', ''),
      cover_image_url = nullif(p_work ->> 'cover_image_url', ''),
      release_date    = nullif(p_work ->> 'release_date', '')::date,
      status          = coalesce(nullif(p_work ->> 'status', ''), 'unknown')::public.work_status,
      metadata        = coalesce(p_work -> 'metadata', '{}'::jsonb)
    where id = p_work_id
    returning id into v_id;

    delete from public.work_creators where work_id = v_id;
    delete from public.work_genres where work_id = v_id;
    delete from public.work_tags where work_id = v_id;
  end if;

  for v_creator in select * from jsonb_array_elements(coalesce(p_creators, '[]'::jsonb)) loop
    continue when nullif(trim(v_creator ->> 'name'), '') is null;
    select id into v_creator_id from public.creators where lower(name) = lower(trim(v_creator ->> 'name'));
    if v_creator_id is null then
      insert into public.creators (name) values (left(trim(v_creator ->> 'name'), 100)) returning id into v_creator_id;
    end if;
    insert into public.work_creators (work_id, creator_id, role, sort_order)
    values (v_id, v_creator_id, v_creator ->> 'role', v_order)
    on conflict do nothing;
    v_order := v_order + 1;
    v_creator_id := null;
  end loop;

  insert into public.work_genres (work_id, genre_id)
  select v_id, g.id from public.genres g where g.id = any (coalesce(p_genre_ids, '{}'))
  on conflict do nothing;

  foreach v_tag in array coalesce(p_tags, '{}') loop
    continue when nullif(trim(v_tag), '') is null;
    insert into public.work_tags (work_id, tag_id) values (v_id, public.ensure_tag(v_tag)) on conflict do nothing;
  end loop;

  return v_id;
end;
$$;

create or replace function public.set_work_external(p_work_id uuid, p_external jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- 呼び出し元が作品の作成者であることを確認
  if not exists (select 1 from public.works where id = p_work_id and created_by = (select auth.uid())) then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  update public.works set
    external_source = p_external ->> 'source',
    external_id     = left(p_external ->> 'id', 100),
    external_url    = nullif(left(p_external ->> 'url', 1000), ''),
    external_data   = p_external -> 'data',
    imported_at     = now()
  where id = p_work_id;
end;
$$;

-- 重複候補（タイトルの類似度 + カテゴリ）。登録前の警告に使用
create or replace function public.find_similar_works(p_title text, p_category text default null, p_limit int default 5)
returns table (id uuid, title text, category text, release_date date, similarity real)
language sql
stable
security invoker
set search_path = ''
as $$
  select w.id, w.title, w.category, w.release_date,
         extensions.similarity(lower(w.title), lower(p_title)) as similarity
  from public.works w
  where (p_category is null or w.category = p_category)
    and (lower(w.title) operator(extensions.%) lower(p_title)
         or lower(w.title) = lower(p_title)
         or lower(p_title) = any (select lower(a) from unnest(w.aliases) a))
  order by similarity desc, w.title
  limit least(greatest(p_limit, 1), 20);
$$;

revoke execute on function public.refresh_work_search_text(uuid) from public, anon, authenticated;
revoke execute on function public.set_work_external(uuid, jsonb) from public, anon;
revoke execute on function public.save_work(uuid, jsonb, jsonb, uuid[], text[], jsonb) from public, anon;
revoke execute on function public.ensure_tag(text) from public, anon;

create or replace function public.works_rate_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.enforce_rate_limit('works', 'created_by', 10, interval '10 minutes');
  return new;
end;
$$;
create trigger works_rate_limit before insert on public.works
  for each row execute function public.works_rate_limit();
