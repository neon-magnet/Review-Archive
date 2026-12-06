-- =============================================================================
-- 04 reviews: レビュー・項目別評価・タグ・画像・編集履歴
-- =============================================================================

-- 項目別評価の項目（行を追加すれば項目を増やせる）
create table public.review_aspects (
  code       text primary key check (code ~ '^[a-z_]{2,30}$'),
  name       text not null,
  sort_order int not null default 0
);
insert into public.review_aspects (code, name, sort_order) values
  ('story', 'ストーリー', 10),
  ('character', 'キャラクター', 20),
  ('world', '世界観・設定', 30),
  ('visual', '演出・映像・作画', 40),
  ('sound', '音楽・サウンド', 50);

create table public.reviews (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  work_id       uuid not null references public.works (id) on delete cascade,
  title         text check (char_length(title) <= 100),
  -- Markdown（生 HTML は表示時に無効化）。||ネタバレ|| 記法で部分的に伏せられる
  body          text not null default '' check (char_length(body) <= 20000),
  -- 総合評価 0〜10（下書きでは未入力可）
  overall_score smallint check (overall_score between 0 and 10),
  is_spoiler    boolean not null default false,
  status        public.review_status not null default 'draft',
  like_count    int not null default 0,
  comment_count int not null default 0,
  published_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- 1 作品につき 1 ユーザー 1 レビュー（過去の内容は review_revisions に保持）
  unique (user_id, work_id),
  check (status = 'draft' or overall_score is not null)
);
create index reviews_work_idx on public.reviews (work_id, status, published_at desc);
create index reviews_user_idx on public.reviews (user_id, status, published_at desc);
create index reviews_published_idx on public.reviews (published_at desc) where status = 'published';
create index reviews_popular_idx on public.reviews (like_count desc, published_at desc) where status = 'published';
create index reviews_score_idx on public.reviews (overall_score desc, published_at desc) where status = 'published';

-- updated_at は本文・評価などの内容が変わったときだけ更新する
-- （いいね数・コメント数の集計更新で「編集済み」と表示されないようにする）
create or replace function public.reviews_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.title is distinct from old.title or new.body is distinct from old.body
     or new.overall_score is distinct from old.overall_score or new.is_spoiler is distinct from old.is_spoiler
     or new.status is distinct from old.status then
    new.updated_at := now();
  end if;
  return new;
end;
$$;

create trigger reviews_set_updated_at
  before update on public.reviews
  for each row execute function public.reviews_set_updated_at();

-- 公開日時の管理（初回公開時に設定。下書きに戻しても保持し、年間集計に使う）
create or replace function public.reviews_set_published_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  if tg_op = 'UPDATE' then
    -- like_count / comment_count は列権限でクライアントから更新不可（集計トリガーのみ更新）
    new.published_at := coalesce(old.published_at, new.published_at);
  else
    new.like_count := 0;
    new.comment_count := 0;
  end if;
  return new;
end;
$$;

create trigger reviews_set_published_at
  before insert or update on public.reviews
  for each row execute function public.reviews_set_published_at();

create table public.review_scores (
  review_id uuid not null references public.reviews (id) on delete cascade,
  aspect    text not null references public.review_aspects (code),
  -- 未評価の項目は行を作らない（0 点扱いにしない）
  score     smallint not null check (score between 0 and 10),
  primary key (review_id, aspect)
);

create table public.review_tags (
  review_id uuid not null references public.reviews (id) on delete cascade,
  tag_id    uuid not null references public.tags (id) on delete cascade,
  primary key (review_id, tag_id)
);
create index review_tags_tag_idx on public.review_tags (tag_id);

create table public.review_images (
  id           uuid primary key default gen_random_uuid(),
  review_id    uuid not null references public.reviews (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  -- Storage バケット review-images 内のパス（<user_id>/<uuid>.<ext>）
  storage_path text not null unique check (char_length(storage_path) <= 300),
  alt          text check (char_length(alt) <= 200),
  sort_order   int not null default 0,
  created_at   timestamptz not null default now()
);
create index review_images_review_idx on public.review_images (review_id, sort_order);

create or replace function public.review_images_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.reviews where id = new.review_id and user_id = new.user_id) then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  if split_part(new.storage_path, '/', 1) <> new.user_id::text then
    raise exception 'invalid storage path' using errcode = '22023';
  end if;
  if (select count(*) from public.review_images where review_id = new.review_id) >= 4 then
    raise exception 'too many images' using errcode = '23514', hint = '画像は 1 レビューにつき 4 枚までです';
  end if;
  return new;
end;
$$;

create trigger review_images_check
  before insert on public.review_images
  for each row execute function public.review_images_check();

-- 編集履歴（公開済みレビューの内容が変わる直前の状態を保存）
create table public.review_revisions (
  id            uuid primary key default gen_random_uuid(),
  review_id     uuid not null references public.reviews (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  title         text,
  body          text not null,
  overall_score smallint,
  scores        jsonb not null default '{}'::jsonb,
  is_spoiler    boolean not null,
  status        public.review_status not null,
  created_at    timestamptz not null default now()
);
create index review_revisions_review_idx on public.review_revisions (review_id, created_at desc);

create or replace function public.reviews_save_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status <> 'draft' and (
       new.title is distinct from old.title or new.body is distinct from old.body
       or new.overall_score is distinct from old.overall_score or new.is_spoiler is distinct from old.is_spoiler) then
    insert into public.review_revisions (review_id, user_id, title, body, overall_score, scores, is_spoiler, status, created_at)
    values (old.id, old.user_id, old.title, old.body, old.overall_score,
            coalesce((select jsonb_object_agg(aspect, score) from public.review_scores where review_id = old.id), '{}'::jsonb),
            old.is_spoiler, old.status, old.updated_at);
  end if;
  return null;
end;
$$;

create trigger reviews_save_revision
  after update on public.reviews
  for each row execute function public.reviews_save_revision();

-- work_stats の更新
create trigger reviews_work_stats
  after insert or update of status, overall_score, work_id or delete on public.reviews
  for each row execute function public.work_stats_trigger();

-- -----------------------------------------------------------------------------
-- 閲覧可否
-- -----------------------------------------------------------------------------
create or replace function public.can_view_review(p_review_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.reviews r
    where r.id = p_review_id
      and (r.user_id = (select auth.uid())
           or public.is_admin()
           or (r.status = 'published' and public.can_view_user_content(r.user_id)))
  );
$$;

alter table public.review_aspects enable row level security;
alter table public.reviews enable row level security;
alter table public.review_scores enable row level security;
alter table public.review_tags enable row level security;
alter table public.review_images enable row level security;
alter table public.review_revisions enable row level security;

create policy "aspects are viewable by everyone" on public.review_aspects for select using (true);

-- 公開済みは公開ユーザーのもののみ。下書き・非公開は本人のみ
create policy "reviews visible per status and privacy" on public.reviews
  for select using (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or (status = 'published' and public.can_view_user_content(user_id))
  );
create policy "users create own reviews" on public.reviews
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_active_user()));
-- 編集は本人のみ
create policy "users update own reviews" on public.reviews
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and (select public.is_active_user()));
-- 削除は本人（＋モデレーションとして管理者）
create policy "users delete own reviews" on public.reviews
  for delete to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

revoke update on public.reviews from anon, authenticated;
grant update (title, body, overall_score, is_spoiler, status) on public.reviews to authenticated;

create policy "review_scores follow review visibility" on public.review_scores
  for select using (public.can_view_review(review_id));
create policy "owners manage review_scores" on public.review_scores
  for all to authenticated
  using (exists (select 1 from public.reviews r where r.id = review_id and r.user_id = (select auth.uid())))
  with check (exists (select 1 from public.reviews r where r.id = review_id and r.user_id = (select auth.uid())));

create policy "review_tags follow review visibility" on public.review_tags
  for select using (public.can_view_review(review_id));
create policy "owners manage review_tags" on public.review_tags
  for all to authenticated
  using (exists (select 1 from public.reviews r where r.id = review_id and r.user_id = (select auth.uid())))
  with check (exists (select 1 from public.reviews r where r.id = review_id and r.user_id = (select auth.uid())));

create policy "review_images follow review visibility" on public.review_images
  for select using (public.can_view_review(review_id));
create policy "owners add review_images" on public.review_images
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "owners delete review_images" on public.review_images
  for delete to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "owners see revisions" on public.review_revisions
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

-- -----------------------------------------------------------------------------
-- RPC: レビューの保存（本文・項目別評価・タグを 1 トランザクションで）
--   p_review: { title, body, overall_score, is_spoiler, status }
--   p_scores: { "story": 8, "music": 6 }  … 未評価の項目は含めない
-- -----------------------------------------------------------------------------
create or replace function public.save_review(
  p_work_id uuid,
  p_review  jsonb,
  p_scores  jsonb default '{}'::jsonb,
  p_tags    text[] default '{}'
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id     uuid;
  v_uid    uuid := (select auth.uid());
  v_key    text;
  v_val    jsonb;
  v_tag    text;
  v_status public.review_status := coalesce(nullif(p_review ->> 'status', ''), 'draft')::public.review_status;
begin
  if v_uid is null or not public.is_active_user() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if cardinality(coalesce(p_tags, '{}')) > 10 then
    raise exception 'too many tags' using errcode = '22023';
  end if;

  select id into v_id from public.reviews where user_id = v_uid and work_id = p_work_id;

  if v_id is null then
    insert into public.reviews (user_id, work_id, title, body, overall_score, is_spoiler, status)
    values (v_uid, p_work_id,
            nullif(trim(p_review ->> 'title'), ''),
            coalesce(p_review ->> 'body', ''),
            (p_review ->> 'overall_score')::smallint,
            coalesce((p_review ->> 'is_spoiler')::boolean, false),
            v_status)
    returning id into v_id;
  else
    update public.reviews set
      title         = nullif(trim(p_review ->> 'title'), ''),
      body          = coalesce(p_review ->> 'body', ''),
      overall_score = (p_review ->> 'overall_score')::smallint,
      is_spoiler    = coalesce((p_review ->> 'is_spoiler')::boolean, false),
      status        = v_status
    where id = v_id;
  end if;

  delete from public.review_scores where review_id = v_id;
  for v_key, v_val in select * from jsonb_each(coalesce(p_scores, '{}'::jsonb)) loop
    continue when v_val is null or jsonb_typeof(v_val) <> 'number';
    insert into public.review_scores (review_id, aspect, score) values (v_id, v_key, (v_val #>> '{}')::smallint);
  end loop;

  delete from public.review_tags where review_id = v_id;
  foreach v_tag in array coalesce(p_tags, '{}') loop
    continue when nullif(trim(v_tag), '') is null;
    insert into public.review_tags (review_id, tag_id) values (v_id, public.ensure_tag(v_tag)) on conflict do nothing;
  end loop;

  -- 公開・更新したら作品をライブラリにも追加する（未登録の場合のみ）
  if v_status = 'published' then
    insert into public.library_items (user_id, work_id, status)
    values (v_uid, p_work_id, 'completed')
    on conflict (user_id, work_id) do nothing;
  end if;

  return v_id;
end;
$$;

revoke execute on function public.save_review(uuid, jsonb, jsonb, text[]) from public, anon;

-- 連続投稿の防止（RPC を経由しない直接の INSERT にも適用）
create or replace function public.reviews_rate_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.enforce_rate_limit('reviews', 'user_id', 10, interval '10 minutes');
  return new;
end;
$$;
create trigger reviews_rate_limit before insert on public.reviews
  for each row execute function public.reviews_rate_limit();
