-- ============================================================================
-- 作品の編集履歴（work_revisions）と重複作品の統合（admin_merge_works）
-- ============================================================================

-- -----------------------------------------------------------------------------
-- 編集履歴: save_work / 統合のたびに作品の完全なスナップショットを保存する
-- -----------------------------------------------------------------------------
create table public.work_revisions (
  id         uuid primary key default gen_random_uuid(),
  work_id    uuid not null references public.works (id) on delete cascade,
  editor_id  uuid references public.profiles (id) on delete set null,
  action     text not null check (action in ('create', 'update', 'merge')),
  -- 統合時の補足（統合元の作品名など）
  note       text check (char_length(note) <= 500),
  snapshot   jsonb not null,
  created_at timestamptz not null default now()
);
create index work_revisions_work_idx on public.work_revisions (work_id, created_at desc);

alter table public.work_revisions enable row level security;
-- 作品情報は公開データのため、履歴も誰でも参照できる（書き込みは definer 関数のみ）
create policy "work revisions are viewable by everyone" on public.work_revisions for select using (true);
revoke insert, update, delete on public.work_revisions from anon, authenticated;

create or replace function public.work_snapshot(p_work_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'category', w.category,
    'title', w.title,
    'original_title', w.original_title,
    'aliases', to_jsonb(w.aliases),
    'description', w.description,
    'cover_image_url', w.cover_image_url,
    'release_date', w.release_date,
    'status', w.status,
    'metadata', w.metadata,
    'creators', coalesce((
      select jsonb_agg(jsonb_build_object('name', c.name, 'role', wc.role) order by wc.sort_order)
      from public.work_creators wc join public.creators c on c.id = wc.creator_id
      where wc.work_id = w.id), '[]'::jsonb),
    'genres', coalesce((
      select jsonb_agg(g.name order by g.sort_order)
      from public.work_genres wg join public.genres g on g.id = wg.genre_id
      where wg.work_id = w.id), '[]'::jsonb),
    'tags', coalesce((
      select jsonb_agg(t.name order by t.name)
      from public.work_tags wt join public.tags t on t.id = wt.tag_id
      where wt.work_id = w.id), '[]'::jsonb))
  from public.works w
  where w.id = p_work_id;
$$;
revoke execute on function public.work_snapshot(uuid) from public, anon, authenticated;

-- save_work（invoker）から呼ぶ。編集権限のある作品にしか記録できない
create or replace function public.record_work_revision(p_work_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_snapshot jsonb;
  v_last     jsonb;
begin
  if p_action not in ('create', 'update') or not public.can_edit_work(p_work_id) then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  v_snapshot := public.work_snapshot(p_work_id);
  select snapshot into v_last from public.work_revisions
   where work_id = p_work_id order by created_at desc limit 1;
  -- 内容が変わっていない保存は履歴に残さない
  if v_last is not null and v_last = v_snapshot then
    return;
  end if;
  insert into public.work_revisions (work_id, editor_id, action, snapshot)
  values (p_work_id, (select auth.uid()), p_action, v_snapshot);
end;
$$;
revoke execute on function public.record_work_revision(uuid, text) from public, anon;
grant execute on function public.record_work_revision(uuid, text) to authenticated;

-- 既存作品の初期版（seed は supabase/seed.sql の末尾で記録）
insert into public.work_revisions (work_id, editor_id, action, snapshot, created_at)
select w.id, w.created_by, 'create', public.work_snapshot(w.id), w.created_at from public.works w;

-- save_work: 保存の最後に履歴を記録する（本体は 20261206000200 と同一）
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

  perform public.record_work_revision(v_id, case when p_work_id is null then 'create' else 'update' end);

  return v_id;
end;
$$;
revoke execute on function public.save_work(uuid, jsonb, jsonb, uuid[], text[], jsonb) from public, anon;

-- -----------------------------------------------------------------------------
-- 統合済み作品の転送先（旧 URL を統合先へリダイレクトする）
-- -----------------------------------------------------------------------------
create table public.work_redirects (
  source_id   uuid primary key,
  target_id   uuid not null references public.works (id) on delete cascade,
  source_title text not null,
  merged_by   uuid references public.profiles (id) on delete set null,
  merged_at   timestamptz not null default now()
);
create index work_redirects_target_idx on public.work_redirects (target_id);
alter table public.work_redirects enable row level security;
create policy "work redirects are viewable by everyone" on public.work_redirects for select using (true);
revoke insert, update, delete on public.work_redirects from anon, authenticated;

-- -----------------------------------------------------------------------------
-- 重複作品の統合（管理者のみ）
--   統合元（source）のレビュー・ライブラリ・お気に入り・履歴・制作者・ジャンル・タグ・
--   別名を統合先（target）へ移し、統合元を削除して転送先を登録する。
--   同じユーザーが両方にレビューしている場合は「公開中 > 更新が新しい」方を残し、
--   もう一方の内容は残した方のレビューの変更履歴（review_revisions）に保存する。
-- -----------------------------------------------------------------------------
create or replace function public.admin_merge_works(p_source uuid, p_target uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source   public.works;
  v_target   public.works;
  v_pair     record;
  v_keep     public.reviews;
  v_drop     public.reviews;
  v_reviews  int := 0;
  v_library  int := 0;
  v_conflict int := 0;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  if p_source is null or p_target is null or p_source = p_target then
    raise exception '統合元と統合先には異なる作品を指定してください' using errcode = '22023';
  end if;
  select * into v_source from public.works where id = p_source for update;
  select * into v_target from public.works where id = p_target for update;
  if v_source.id is null or v_target.id is null then
    raise exception '作品が見つかりません' using errcode = 'P0002';
  end if;

  -- レビュー: 重複するユーザー分を先に解決する
  for v_pair in
    select s.id as source_review, t.id as target_review
    from public.reviews s join public.reviews t on t.user_id = s.user_id and t.work_id = p_target
    where s.work_id = p_source
  loop
    v_conflict := v_conflict + 1;
    select * into v_keep from public.reviews where id = v_pair.target_review;
    select * into v_drop from public.reviews where id = v_pair.source_review;
    if (v_drop.status = 'published' and v_keep.status <> 'published')
       or (v_drop.status = v_keep.status and v_drop.updated_at > v_keep.updated_at) then
      select * into v_keep from public.reviews where id = v_pair.source_review;
      select * into v_drop from public.reviews where id = v_pair.target_review;
    end if;
    insert into public.review_revisions (review_id, user_id, title, body, overall_score, scores, is_spoiler, status, created_at)
    values (v_keep.id, v_drop.user_id, v_drop.title, v_drop.body, v_drop.overall_score,
            coalesce((select jsonb_object_agg(rs.aspect, rs.score) from public.review_scores rs where rs.review_id = v_drop.id), '{}'::jsonb),
            v_drop.is_spoiler, v_drop.status, v_drop.updated_at);
    delete from public.reviews where id = v_drop.id;
    if v_keep.work_id = p_source then
      update public.reviews set work_id = p_target where id = v_keep.id;
    end if;
  end loop;
  update public.reviews set work_id = p_target where work_id = p_source;
  get diagnostics v_reviews = row_count;
  v_reviews := v_reviews + v_conflict;

  -- ライブラリ: 重複する場合は統合先に進んだ方の記録をまとめる
  update public.library_items t set
    status            = case when s.updated_at > t.updated_at then s.status else t.status end,
    progress_percent  = case when s.updated_at > t.updated_at then s.progress_percent else t.progress_percent end,
    progress_current  = case when s.updated_at > t.updated_at then s.progress_current else t.progress_current end,
    progress_total    = coalesce(t.progress_total, s.progress_total),
    progress_detail   = s.progress_detail || t.progress_detail,
    started_at        = least(s.started_at, t.started_at),
    completed_at      = greatest(s.completed_at, t.completed_at),
    consumption_count = greatest(s.consumption_count, t.consumption_count),
    personal_note     = nullif(left(concat_ws(E'\n', t.personal_note, s.personal_note), 2000), '')
  from public.library_items s
  where s.work_id = p_source and t.work_id = p_target and t.user_id = s.user_id;
  delete from public.library_items s
  where s.work_id = p_source
    and exists (select 1 from public.library_items t where t.work_id = p_target and t.user_id = s.user_id);
  update public.library_items set work_id = p_target where work_id = p_source;
  get diagnostics v_library = row_count;

  insert into public.favorites (user_id, work_id, created_at)
  select user_id, p_target, created_at from public.favorites where work_id = p_source
  on conflict do nothing;
  update public.activity_logs set work_id = p_target where work_id = p_source;

  -- 作品情報: 制作者・ジャンル・タグ・別名・外部 ID を補完する
  insert into public.work_creators (work_id, creator_id, role, sort_order)
  select p_target, creator_id, role, sort_order + 1000 from public.work_creators where work_id = p_source
  on conflict do nothing;
  insert into public.work_genres (work_id, genre_id)
  select p_target, genre_id from public.work_genres where work_id = p_source on conflict do nothing;
  insert into public.work_tags (work_id, tag_id)
  select p_target, tag_id from public.work_tags where work_id = p_source on conflict do nothing;

  update public.works w set
    aliases = coalesce((
      select array_agg(distinct a) from unnest(
        w.aliases || v_source.aliases || array[v_source.title, v_source.original_title]) a
      where a is not null and a <> '' and lower(a) <> lower(w.title)
        and lower(a) is distinct from lower(w.original_title)), '{}'),
    original_title  = coalesce(w.original_title, v_source.original_title),
    description     = coalesce(w.description, v_source.description),
    cover_image_url = coalesce(w.cover_image_url, v_source.cover_image_url),
    release_date    = coalesce(w.release_date, v_source.release_date),
    metadata        = v_source.metadata || w.metadata
  where w.id = p_target;
  if v_target.external_source is null and v_source.external_source is not null then
    update public.works set external_source = null, external_id = null where id = p_source;
    update public.works set
      external_source = v_source.external_source, external_id = v_source.external_id,
      external_url = v_source.external_url, external_data = v_source.external_data,
      imported_at = v_source.imported_at
    where id = p_target;
  end if;

  update public.reports set target_id = p_target where target_type = 'work' and target_id = p_source
    and not exists (select 1 from public.reports r2 where r2.reporter_id = reports.reporter_id
                      and r2.target_type = 'work' and r2.target_id = p_target and r2.status = 'open');

  -- 旧 ID からの転送（統合元へ向いていた転送も付け替える）
  update public.work_redirects set target_id = p_target where target_id = p_source;
  insert into public.work_redirects (source_id, target_id, source_title, merged_by)
  values (p_source, p_target, v_source.title, (select auth.uid()))
  on conflict (source_id) do update set target_id = excluded.target_id;

  delete from public.works where id = p_source;

  perform public.refresh_work_stats(p_target);
  perform public.refresh_work_search_text(p_target);

  insert into public.work_revisions (work_id, editor_id, action, note, snapshot)
  values (p_target, (select auth.uid()), 'merge',
          left(format('「%s」を統合', v_source.title), 500), public.work_snapshot(p_target));

  return jsonb_build_object('reviews', v_reviews, 'library', v_library, 'conflicts', v_conflict);
end;
$$;
revoke execute on function public.admin_merge_works(uuid, uuid) from public, anon;
grant execute on function public.admin_merge_works(uuid, uuid) to authenticated;

-- 重複候補（同じカテゴリでタイトルが一致・類似する作品の組）。管理画面で使用
create or replace function public.admin_duplicate_candidates(p_limit int default 30)
returns table (a_id uuid, a_title text, b_id uuid, b_title text, category text, similarity real)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  return query
  select a.id, a.title, b.id, b.title, a.category,
         extensions.similarity(public.search_normalize(a.title), public.search_normalize(b.title))
  from public.works a
  join public.works b on b.category = a.category and b.id > a.id
  where public.search_normalize(a.title) = public.search_normalize(b.title)
     or extensions.similarity(public.search_normalize(a.title), public.search_normalize(b.title)) >= 0.5
     or public.search_normalize(b.title) = any (select public.search_normalize(x) from unnest(a.aliases) x)
     or public.search_normalize(a.title) = any (select public.search_normalize(x) from unnest(b.aliases) x)
  order by 6 desc, a.title
  limit least(greatest(p_limit, 1), 100);
end;
$$;
revoke execute on function public.admin_duplicate_candidates(int) from public, anon;
grant execute on function public.admin_duplicate_candidates(int) to authenticated;
