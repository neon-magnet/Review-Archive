-- =============================================================================
-- メディアミックスの作品関係（原作 ⇔ アニメ ⇔ 劇場版 ⇔ ゲーム …）
--   work_relations : 作品と作品を結ぶ辺（「from は to の <type> である」）
--   get_work_franchise()           : 再帰 CTE で関係をたどり、シリーズ全体（連結成分）を求める
--   franchise_rating_comparison()  : 関係ごとに「両方を評価した人」「片方だけの人」の平均点を比べる
-- =============================================================================

create type public.work_relation_type as enum (
  'adaptation', -- from は to の映像化・ゲーム化などのメディア化（例: アニメ → 原作漫画）
  'sequel',     -- from は to の続編
  'spin_off',   -- from は to のスピンオフ
  'remake',     -- from は to のリメイク
  'related'     -- その他の関連作品
);

create table public.work_relations (
  id           uuid primary key default gen_random_uuid(),
  from_work_id uuid not null references public.works (id) on delete cascade,
  to_work_id   uuid not null references public.works (id) on delete cascade,
  type         public.work_relation_type not null,
  -- どこまでを扱っているか（例: 「原作1〜5巻に相当」）
  coverage     text check (char_length(coverage) <= 100),
  -- 続きはどこから（例: 「続きは原作6巻から」）
  continuation text check (char_length(continuation) <= 100),
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint work_relations_no_self_loop check (from_work_id <> to_work_id)
);

-- 同じ 2 作品の間には関係を 1 本だけ（向きを問わない）: 式インデックスで一意制約にする
create unique index work_relations_pair_key
  on public.work_relations (least(from_work_id, to_work_id), greatest(from_work_id, to_work_id));
-- 再帰でたどるときは両方向から引くので、両端それぞれにインデックスを張る
create index work_relations_from_idx on public.work_relations (from_work_id);
create index work_relations_to_idx on public.work_relations (to_work_id);

create trigger work_relations_set_updated_at
  before update on public.work_relations
  for each row execute function public.set_updated_at();

-- 連続登録の防止
create or replace function public.work_relations_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.enforce_rate_limit('work_relations', 'created_by', 30, interval '1 hour');
  return new;
end;
$$;
revoke execute on function public.work_relations_rate_limit() from public, anon, authenticated;

create trigger work_relations_rate_limit
  before insert on public.work_relations
  for each row execute function public.work_relations_rate_limit();

-- -----------------------------------------------------------------------------
-- RLS
--   参照: 誰でも（作品情報と同じく公開情報）
--   登録: どちらかの作品の登録者、または管理者（can_edit_work）
--   更新・削除: 登録した本人、どちらかの作品の登録者、または管理者
-- -----------------------------------------------------------------------------
alter table public.work_relations enable row level security;

create policy "work relations are viewable by everyone" on public.work_relations
  for select using (true);

create policy "work editors create relations" on public.work_relations
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (public.can_edit_work(from_work_id) or public.can_edit_work(to_work_id))
  );

create policy "creators or work editors update relations" on public.work_relations
  for update to authenticated
  using (
    (select public.is_active_user())
    and (created_by = (select auth.uid()) or public.can_edit_work(from_work_id) or public.can_edit_work(to_work_id))
  )
  with check (public.can_edit_work(from_work_id) or public.can_edit_work(to_work_id) or created_by = (select auth.uid()));

create policy "creators or work editors delete relations" on public.work_relations
  for delete to authenticated
  using (
    (select public.is_active_user())
    and (created_by = (select auth.uid()) or public.can_edit_work(from_work_id) or public.can_edit_work(to_work_id))
  );

revoke insert, update on public.work_relations from anon, authenticated;
grant insert (from_work_id, to_work_id, type, coverage, continuation, created_by) on public.work_relations to authenticated;
-- 更新できるのは説明部分だけ（端点を付け替えるときは削除して登録し直す）
grant update (type, coverage, continuation) on public.work_relations to authenticated;

-- 重複作品の統合時: 統合元に付いていた関係を統合先へ付け替える
--   admin_merge_works() は統合元を削除する直前に work_redirects へ行を入れるので、そこで拾う
create or replace function public.work_redirects_move_relations()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- 付け替えると自己ループ・重複になるもの（相手が統合先、または相手と統合先の間に既に関係がある）は先に消す
  with moving as (
    select r.id, case when r.from_work_id = new.source_id then r.to_work_id else r.from_work_id end as other
    from public.work_relations r
    where new.source_id in (r.from_work_id, r.to_work_id)
  )
  delete from public.work_relations d
  using moving m
  where d.id = m.id
    and (m.other = new.target_id
         or exists (select 1 from public.work_relations o
                    where new.target_id in (o.from_work_id, o.to_work_id)
                      and m.other in (o.from_work_id, o.to_work_id)));
  update public.work_relations set from_work_id = new.target_id where from_work_id = new.source_id;
  update public.work_relations set to_work_id = new.target_id where to_work_id = new.source_id;
  return new;
end;
$$;
revoke execute on function public.work_redirects_move_relations() from public, anon, authenticated;

create trigger work_redirects_move_relations
  after insert or update of target_id on public.work_redirects
  for each row execute function public.work_redirects_move_relations();

-- -----------------------------------------------------------------------------
-- 再帰 CTE: 作品から関係を（向きを無視して）たどり、つながっている作品をすべて返す
--   depth : 起点からの最短距離
--   path  : 起点からの経路（循環の検出に使う。PostgreSQL 14+ の CYCLE 句でも同じことができる）
--   深さ（最大 6）と件数（最大 50）に上限を設け、巨大なグラフでも暴走しないようにする
-- -----------------------------------------------------------------------------
create or replace function public.get_work_franchise(p_work_id uuid, p_max_depth int default 4)
returns table (work_id uuid, depth int, path uuid[])
language sql
stable
security invoker
set search_path = ''
as $$
  with recursive walk (work_id, depth, path) as (
    -- 非再帰項: 起点
    select w.id, 0, array[w.id]
    from public.works w
    where w.id = p_work_id
    union all
    -- 再帰項: 直前の行から 1 辺進む（from→to と to→from の両方向）
    select n.next_id, walk.depth + 1, walk.path || n.next_id
    from walk
    cross join lateral (
      select r.to_work_id as next_id from public.work_relations r where r.from_work_id = walk.work_id
      union all
      select r.from_work_id from public.work_relations r where r.to_work_id = walk.work_id
    ) n
    where walk.depth < least(greatest(coalesce(p_max_depth, 4), 1), 6)
      and n.next_id <> all (walk.path) -- すでに通った作品には戻らない（循環の防止）
  )
  -- 複数の経路で到達した作品は、最短のものだけを残す
  select distinct on (walk.work_id) walk.work_id, walk.depth, walk.path
  from walk
  order by walk.work_id, walk.depth, walk.path
  limit 50;
$$;
grant execute on function public.get_work_franchise(uuid, int) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 関係ごとの評価比較（原作ファンとメディア化作品ファンの差）
--   security invoker なので reviews の RLS がそのまま効き、閲覧者が見られる公開レビューだけで集計する
--   FULL OUTER JOIN で「両方を評価」「from だけ」「to だけ」の 3 群に分け、FILTER 付き集計で平均を出す
-- -----------------------------------------------------------------------------
create or replace function public.franchise_rating_comparison(p_work_id uuid)
returns table (
  relation_id     uuid,
  from_work_id    uuid,
  to_work_id      uuid,
  both_count      int,
  both_from_avg   numeric,
  both_to_avg     numeric,
  from_only_count int,
  from_only_avg   numeric,
  to_only_count   int,
  to_only_avg     numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with nodes as (
    select f.work_id from public.get_work_franchise(p_work_id) f
  ),
  edges as (
    select r.id, r.from_work_id, r.to_work_id
    from public.work_relations r
    where r.from_work_id in (select work_id from nodes)
      and r.to_work_id in (select work_id from nodes)
  ),
  scored as (
    select rv.user_id, rv.work_id, rv.overall_score::numeric as score
    from public.reviews rv
    where rv.status = 'published'
      and rv.overall_score is not null
      and rv.work_id in (select work_id from nodes)
  )
  select
    e.id, e.from_work_id, e.to_work_id,
    count(*) filter (where p.from_score is not null and p.to_score is not null)::int,
    round(avg(p.from_score) filter (where p.to_score is not null), 2),
    round(avg(p.to_score) filter (where p.from_score is not null), 2),
    count(*) filter (where p.from_score is not null and p.to_score is null)::int,
    round(avg(p.from_score) filter (where p.to_score is null), 2),
    count(*) filter (where p.to_score is not null and p.from_score is null)::int,
    round(avg(p.to_score) filter (where p.from_score is null), 2)
  from edges e
  left join lateral (
    select a.score as from_score, b.score as to_score
    from (select user_id, score from scored where work_id = e.from_work_id) a
    full outer join (select user_id, score from scored where work_id = e.to_work_id) b using (user_id)
  ) p on true
  group by e.id, e.from_work_id, e.to_work_id;
$$;
grant execute on function public.franchise_rating_comparison(uuid) to anon, authenticated;
