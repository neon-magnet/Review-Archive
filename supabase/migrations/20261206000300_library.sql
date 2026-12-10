-- =============================================================================
-- 03 library: ライブラリ・お気に入り・アクティビティ履歴
-- =============================================================================

create table public.library_items (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  work_id           uuid not null references public.works (id) on delete cascade,
  status            public.library_status not null default 'planned',
  started_at        date,
  completed_at      date,
  -- 鑑賞・読了・クリア回数
  consumption_count int not null default 0 check (consumption_count between 0 and 999),
  progress_percent  smallint check (progress_percent between 0 and 100),
  -- 巻数・話数・ページ数・プレイ時間など（単位は categories.progress_unit）
  progress_current  int check (progress_current between 0 and 1000000),
  progress_total    int check (progress_total between 1 and 1000000),
  -- カテゴリ固有の進捗（ゲームのクリア状況など）。例: {"clear_status": "all_clear"}
  progress_detail   jsonb not null default '{}'::jsonb check (jsonb_typeof(progress_detail) = 'object'),
  personal_note     text check (char_length(personal_note) <= 2000),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (user_id, work_id),
  check (completed_at is null or started_at is null or completed_at >= started_at),
  check (progress_current is null or progress_total is null or progress_current <= progress_total)
);
create index library_items_user_status_idx on public.library_items (user_id, status, updated_at desc);
create index library_items_work_idx on public.library_items (work_id);
create index library_items_completed_idx on public.library_items (user_id, completed_at);

create trigger library_items_set_updated_at
  before update on public.library_items
  for each row execute function public.set_updated_at();

-- 完了時に完了日・進捗を補完する
create or replace function public.library_items_normalize()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'completed' then
    if new.completed_at is null then
      new.completed_at := public.jst_date(now());
    end if;
    new.progress_percent := 100;
    if tg_op = 'INSERT' or old.status is distinct from 'completed' then
      new.consumption_count := greatest(new.consumption_count, 1);
    end if;
  end if;
  if new.status in ('in_progress', 'completed') and new.started_at is null then
    new.started_at := coalesce(new.completed_at, public.jst_date(now()));
    if new.started_at > coalesce(new.completed_at, new.started_at) then
      new.started_at := new.completed_at;
    end if;
  end if;
  if new.progress_percent is null and new.progress_current is not null and new.progress_total is not null then
    new.progress_percent := round(100.0 * new.progress_current / new.progress_total);
  end if;
  return new;
end;
$$;

create trigger library_items_normalize
  before insert or update on public.library_items
  for each row execute function public.library_items_normalize();

-- -----------------------------------------------------------------------------
-- favorites
-- -----------------------------------------------------------------------------
create table public.favorites (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  work_id    uuid not null references public.works (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, work_id)
);
create index favorites_work_idx on public.favorites (work_id);

-- -----------------------------------------------------------------------------
-- activity_logs（ステータス変更・進捗の履歴。トリガーのみが書き込む）
-- -----------------------------------------------------------------------------
create table public.activity_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  work_id     uuid not null references public.works (id) on delete cascade,
  type        public.activity_type not null,
  from_status public.library_status,
  to_status   public.library_status,
  progress    smallint,
  created_at  timestamptz not null default now()
);
create index activity_logs_user_idx on public.activity_logs (user_id, created_at desc);
create index activity_logs_work_idx on public.activity_logs (work_id, created_at desc);

create or replace function public.library_items_log_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type public.activity_type;
begin
  if tg_op = 'INSERT' then
    v_type := case new.status
      when 'planned' then 'added' when 'in_progress' then 'started' when 'completed' then 'completed'
      when 'on_hold' then 'on_hold' when 'replanned' then 'replanned' when 'dropped' then 'dropped' end;
    insert into public.activity_logs (user_id, work_id, type, to_status, progress)
    values (new.user_id, new.work_id, v_type, new.status, new.progress_percent);
  elsif new.status is distinct from old.status then
    v_type := case new.status
      when 'planned' then 'added' when 'in_progress' then 'started' when 'completed' then 'completed'
      when 'on_hold' then 'on_hold' when 'replanned' then 'replanned' when 'dropped' then 'dropped' end;
    insert into public.activity_logs (user_id, work_id, type, from_status, to_status, progress)
    values (new.user_id, new.work_id, v_type, old.status, new.status, new.progress_percent);
  elsif new.progress_percent is distinct from old.progress_percent
        or new.progress_current is distinct from old.progress_current then
    -- 同じ作品の進捗更新が 1 時間以内に続いた場合は 1 件にまとめる
    update public.activity_logs set progress = new.progress_percent, created_at = now()
    where id = (
      select id from public.activity_logs
      where user_id = new.user_id and work_id = new.work_id and type = 'progress'
        and created_at > now() - interval '1 hour'
      order by created_at desc limit 1);
    if not found then
      insert into public.activity_logs (user_id, work_id, type, from_status, to_status, progress)
      values (new.user_id, new.work_id, 'progress', old.status, new.status, new.progress_percent);
    end if;
  end if;
  return null;
end;
$$;

create trigger library_items_log_activity
  after insert or update on public.library_items
  for each row execute function public.library_items_log_activity();

-- -----------------------------------------------------------------------------
-- work_stats の再計算（レビュー側のトリガーからも呼ばれる）
-- -----------------------------------------------------------------------------
create or replace function public.refresh_work_stats(p_work_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.work_stats as s (work_id, review_count, score_sum, score_avg,
                                      library_count, completed_count, favorite_count, updated_at)
  select p_work_id,
         coalesce(r.cnt, 0), coalesce(r.total, 0), r.avg,
         (select count(*) from public.library_items l where l.work_id = p_work_id),
         (select count(*) from public.library_items l where l.work_id = p_work_id and l.status = 'completed'),
         (select count(*) from public.favorites f where f.work_id = p_work_id),
         now()
  from (
    select count(*)::int as cnt, sum(overall_score)::int as total, round(avg(overall_score), 2) as avg
    from public.reviews
    where work_id = p_work_id and status = 'published'
  ) r
  on conflict (work_id) do update set
    review_count    = excluded.review_count,
    score_sum       = excluded.score_sum,
    score_avg       = excluded.score_avg,
    library_count   = excluded.library_count,
    completed_count = excluded.completed_count,
    favorite_count  = excluded.favorite_count,
    updated_at      = excluded.updated_at;
end;
$$;

create or replace function public.work_stats_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    -- 作品自体が削除中の場合は何もしない
    if exists (select 1 from public.works where id = old.work_id) then
      perform public.refresh_work_stats(old.work_id);
    end if;
  end if;
  if tg_op in ('INSERT', 'UPDATE') and (tg_op = 'INSERT' or new.work_id is distinct from old.work_id) then
    perform public.refresh_work_stats(new.work_id);
  end if;
  return null;
end;
$$;

create trigger library_items_work_stats
  after insert or update of status, work_id or delete on public.library_items
  for each row execute function public.work_stats_trigger();
create trigger favorites_work_stats
  after insert or delete on public.favorites
  for each row execute function public.work_stats_trigger();

revoke execute on function public.refresh_work_stats(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- RLS（非公開ユーザー・ブロック中のユーザーのライブラリは参照不可）
-- -----------------------------------------------------------------------------
alter table public.library_items enable row level security;
alter table public.favorites enable row level security;
alter table public.activity_logs enable row level security;

create policy "library visible per owner privacy" on public.library_items
  for select using (public.can_view_user_content(user_id));
create policy "users add to own library" on public.library_items
  for insert to authenticated with check (user_id = (select auth.uid()) and (select public.is_active_user()));
create policy "users update own library" on public.library_items
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "users delete own library" on public.library_items
  for delete to authenticated using (user_id = (select auth.uid()));

revoke update on public.library_items from anon, authenticated;
grant update (status, started_at, completed_at, consumption_count, progress_percent, progress_current,
              progress_total, progress_detail, personal_note) on public.library_items to authenticated;

create policy "favorites visible per owner privacy" on public.favorites
  for select using (public.can_view_user_content(user_id));
create policy "users add own favorites" on public.favorites
  for insert to authenticated with check (user_id = (select auth.uid()) and (select public.is_active_user()));
create policy "users delete own favorites" on public.favorites
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "activity visible per owner privacy" on public.activity_logs
  for select using (public.can_view_user_content(user_id));

-- 個人メモは本人のみ参照可能（列権限で他者からの参照を禁止し、本人は関数経由で取得）
revoke select on public.library_items from anon, authenticated;
grant select (id, user_id, work_id, status, started_at, completed_at, consumption_count, progress_percent,
              progress_current, progress_total, progress_detail, created_at, updated_at)
  on public.library_items to anon, authenticated;

create or replace function public.my_library_notes(p_work_ids uuid[] default null)
returns table (work_id uuid, personal_note text)
language sql
stable
security definer
set search_path = ''
as $$
  select l.work_id, l.personal_note
  from public.library_items l
  where l.user_id = (select auth.uid())
    and l.personal_note is not null
    and (p_work_ids is null or l.work_id = any (p_work_ids));
$$;
revoke execute on function public.my_library_notes(uuid[]) from public, anon;
