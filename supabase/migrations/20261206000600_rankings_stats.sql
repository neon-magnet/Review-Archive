-- =============================================================================
-- 06 rankings / stats: 検索・ランキング・年間ベスト・統計
-- =============================================================================

-- ランキング条件（管理者が変更可能。1 行のみ）
create table public.ranking_settings (
  id                     int primary key default 1 check (id = 1),
  -- 総合ランキングに載るための最低レビュー数
  min_reviews            int not null default 3 check (min_reviews between 1 and 1000),
  -- 高評価ランキングの最低レビュー数
  high_rated_min_reviews int not null default 5 check (high_rated_min_reviews between 1 and 1000),
  -- ベイズ平均の事前レビュー数 m（大きいほどレビュー数の少ない作品が全体平均に近づく）
  bayes_weight           int not null default 5 check (bayes_weight between 0 and 1000),
  -- 急上昇: 直近 N 日と、その前の N 日の活動量を比較
  trending_days          int not null default 7 check (trending_days between 1 and 90),
  -- 新作: 発売・公開から N 日以内
  new_release_days       int not null default 365 check (new_release_days between 1 and 3650),
  updated_at             timestamptz not null default now(),
  updated_by             uuid references public.profiles (id) on delete set null
);
insert into public.ranking_settings (id) values (1);

alter table public.ranking_settings enable row level security;
create policy "ranking settings are viewable by everyone" on public.ranking_settings for select using (true);
create policy "admins update ranking settings" on public.ranking_settings
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create trigger ranking_settings_set_updated_at
  before update on public.ranking_settings
  for each row execute function public.set_updated_at();

-- 期間 → 集計範囲（JST 基準）
--   week: 直近 7 日 / month: 今月 / year: 今年 / all: 全期間 / p_year 指定時: その年
create or replace function public.period_range(p_period text, p_year int default null,
                                               out range_start timestamptz, out range_end timestamptz)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_now_jst timestamp := now() at time zone 'Asia/Tokyo';
begin
  if p_year is not null then
    select y.range_start, y.range_end into range_start, range_end from public.jst_year_range(p_year) y;
    return;
  end if;
  range_end := now() + interval '1 second';
  range_start := case p_period
    when 'week' then now() - interval '7 days'
    when 'month' then date_trunc('month', v_now_jst) at time zone 'Asia/Tokyo'
    when 'year' then date_trunc('year', v_now_jst) at time zone 'Asia/Tokyo'
    else '-infinity'::timestamptz
  end;
end;
$$;

-- -----------------------------------------------------------------------------
-- 作品検索
-- -----------------------------------------------------------------------------
create or replace function public.search_works(
  p_q        text default null,
  p_category text default null,
  p_genre    text default null,   -- genres.slug
  p_tag      text default null,   -- tags.slug
  p_creator  text default null,
  p_year     int default null,
  p_sort     text default 'popular', -- popular / rating / newest / added / title
  p_limit    int default 24,
  p_offset   int default 0
)
returns table (
  id uuid, title text, original_title text, category text, cover_image_url text, release_date date,
  is_sample boolean, review_count int, score_avg numeric, library_count int, total_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with filtered as (
    select w.*, coalesce(s.review_count, 0) as rc, s.score_avg as sa, coalesce(s.library_count, 0) as lc
    from public.works w
    left join public.work_stats s on s.work_id = w.id
    where (p_category is null or w.category = p_category)
      and (p_q is null or w.search_text like '%' || lower(p_q) || '%'
           or w.search_text operator(extensions.%) lower(p_q))
      and (p_year is null or extract(year from w.release_date) = p_year)
      and (p_genre is null or exists (
            select 1 from public.work_genres wg join public.genres g on g.id = wg.genre_id
            where wg.work_id = w.id and g.slug = p_genre))
      and (p_tag is null or exists (
            select 1 from public.work_tags wt join public.tags t on t.id = wt.tag_id
            where wt.work_id = w.id and t.slug = public.tag_slug(p_tag)))
      and (p_creator is null or exists (
            select 1 from public.work_creators wc join public.creators c on c.id = wc.creator_id
            where wc.work_id = w.id and lower(c.name) like '%' || lower(p_creator) || '%'))
  )
  select f.id, f.title, f.original_title, f.category, f.cover_image_url, f.release_date, f.is_sample,
         f.rc, f.sa, f.lc, count(*) over ()
  from filtered f
  order by
    case when p_sort = 'popular' then f.lc + f.rc end desc nulls last,
    case when p_sort = 'rating' then f.sa end desc nulls last,
    case when p_sort = 'rating' then f.rc end desc,
    case when p_sort = 'newest' then f.release_date end desc nulls last,
    case when p_sort = 'added' then f.created_at end desc,
    case when p_sort = 'title' then f.title end asc,
    case when p_q is not null then extensions.similarity(f.search_text, lower(p_q)) end desc nulls last,
    f.created_at desc
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$$;

-- -----------------------------------------------------------------------------
-- ランキング
--   p_kind: overall（ベイズ平均）/ high_rated（平均点・最低件数あり）/ popular（ライブラリ追加・レビュー・お気に入り）
--           most_reviewed（レビュー数）/ new（新作のベイズ平均）/ trending（直近の活動量の伸び）
--   p_period: all / year / month / week（p_year 指定時はその年。JST 基準）
-- -----------------------------------------------------------------------------
create or replace function public.get_rankings(
  p_kind     text default 'overall',
  p_period   text default 'all',
  p_category text default null,
  p_year     int default null,
  p_limit    int default 20,
  p_offset   int default 0
)
returns table (
  rank bigint, work_id uuid, title text, category text, cover_image_url text, release_date date,
  is_sample boolean, review_count int, avg_score numeric, weighted_score numeric, activity int, previous_activity int
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  cfg     public.ranking_settings;
  v_from  timestamptz;
  v_to    timestamptz;
  v_mean  numeric;
  v_now   timestamptz := now();
begin
  select * into cfg from public.ranking_settings where id = 1;
  select r.range_start, r.range_end into v_from, v_to from public.period_range(p_period, p_year) r;

  if p_kind = 'trending' then
    v_to := v_now;
    v_from := v_now - make_interval(days => cfg.trending_days);
  end if;

  -- 期間内・カテゴリ内の公開レビュー全体の平均（ベイズ平均の事前平均 C）
  select avg(r.overall_score) into v_mean
  from public.reviews r join public.works w on w.id = r.work_id
  where r.status = 'published' and r.published_at >= v_from and r.published_at < v_to
    and (p_category is null or w.category = p_category);
  v_mean := coalesce(v_mean, 5);

  return query
  with rv as (
    select r.work_id, count(*)::int as cnt, round(avg(r.overall_score), 2) as avg
    from public.reviews r
    where r.status = 'published' and r.published_at >= v_from and r.published_at < v_to
    group by r.work_id
  ),
  act as (
    -- 活動量 = ライブラリ追加 + 公開レビュー + お気に入り
    select x.work_id, count(*)::int as cnt from (
      select l.work_id from public.library_items l where l.created_at >= v_from and l.created_at < v_to
      union all
      select r.work_id from public.reviews r
       where r.status = 'published' and r.published_at >= v_from and r.published_at < v_to
      union all
      select f.work_id from public.favorites f where f.created_at >= v_from and f.created_at < v_to
    ) x group by x.work_id
  ),
  prev as (
    select x.work_id, count(*)::int as cnt from (
      select l.work_id from public.library_items l
       where p_kind = 'trending' and l.created_at >= v_from - (v_to - v_from) and l.created_at < v_from
      union all
      select r.work_id from public.reviews r
       where p_kind = 'trending' and r.status = 'published'
         and r.published_at >= v_from - (v_to - v_from) and r.published_at < v_from
      union all
      select f.work_id from public.favorites f
       where p_kind = 'trending' and f.created_at >= v_from - (v_to - v_from) and f.created_at < v_from
    ) x group by x.work_id
  ),
  scored as (
    select w.id, w.title, w.category, w.cover_image_url, w.release_date, w.is_sample,
           coalesce(rv.cnt, 0) as cnt, rv.avg,
           case when rv.cnt is null then null
                else round((rv.cnt * rv.avg + cfg.bayes_weight * v_mean) / (rv.cnt + cfg.bayes_weight), 3) end as bayes,
           coalesce(act.cnt, 0) as activity,
           coalesce(prev.cnt, 0) as previous
    from public.works w
    left join rv on rv.work_id = w.id
    left join act on act.work_id = w.id
    left join prev on prev.work_id = w.id
    where (p_category is null or w.category = p_category)
      and case p_kind
        when 'overall' then coalesce(rv.cnt, 0) >= cfg.min_reviews
        when 'high_rated' then coalesce(rv.cnt, 0) >= cfg.high_rated_min_reviews
        when 'popular' then coalesce(act.cnt, 0) > 0
        when 'most_reviewed' then coalesce(rv.cnt, 0) > 0
        when 'new' then coalesce(rv.cnt, 0) >= 1 and w.release_date is not null
          and w.release_date >= case when p_year is not null then make_date(p_year, 1, 1)
                                     else public.jst_date(v_now) - cfg.new_release_days end
          and (p_year is null or w.release_date < make_date(p_year + 1, 1, 1))
        when 'trending' then coalesce(act.cnt, 0) >= 2 and coalesce(act.cnt, 0) > coalesce(prev.cnt, 0)
        else false
      end
  )
  select row_number() over (order by
           case p_kind
             when 'overall' then s.bayes
             when 'new' then s.bayes
             when 'high_rated' then s.avg
             when 'popular' then s.activity::numeric
             when 'most_reviewed' then s.cnt::numeric
             when 'trending' then (s.activity - s.previous)::numeric
           end desc nulls last,
           s.cnt desc, s.activity desc, s.title),
         s.id, s.title, s.category, s.cover_image_url, s.release_date, s.is_sample,
         s.cnt, s.avg, s.bayes, s.activity, s.previous
  from scored s
  order by 1
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;

-- -----------------------------------------------------------------------------
-- 個人の年間ベスト（JST の暦年）。非公開ユーザーは本人・管理者のみ
-- -----------------------------------------------------------------------------
create or replace function public.get_user_year_summary(p_user uuid, p_year int)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_from  timestamptz;
  v_to    timestamptz;
  v_self  boolean := p_user = (select auth.uid());
  v_result jsonb;
begin
  if not public.can_view_user_content(p_user) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select range_start, range_end into v_from, v_to from public.jst_year_range(p_year);

  with yr as (
    select r.id as review_id, r.work_id, r.overall_score, r.published_at, r.title as review_title,
           w.title, w.category, w.cover_image_url, w.release_date
    from public.reviews r join public.works w on w.id = r.work_id
    where r.user_id = p_user
      and (r.status = 'published' or (v_self and r.status = 'private'))
      and r.published_at >= v_from and r.published_at < v_to
  ),
  done as (
    select l.work_id, l.completed_at, w.title, w.category, w.cover_image_url,
           (select r.overall_score from public.reviews r
             where r.user_id = p_user and r.work_id = l.work_id
               and (r.status = 'published' or (v_self and r.status = 'private'))) as score
    from public.library_items l join public.works w on w.id = l.work_id
    where l.user_id = p_user and l.completed_at >= make_date(p_year, 1, 1) and l.completed_at < make_date(p_year + 1, 1, 1)
  ),
  best as (
    select distinct on (category) * from yr order by category, overall_score desc, published_at
  )
  select jsonb_build_object(
    'year', p_year,
    'review_count', (select count(*) from yr),
    'completed_count', (select count(*) from done),
    'avg_score', (select round(avg(overall_score), 2) from yr),
    'top10', coalesce((select jsonb_agg(to_jsonb(t) order by t.overall_score desc, t.published_at)
                        from (select * from yr order by overall_score desc, published_at limit 10) t), '[]'::jsonb),
    'best_by_category', coalesce((select jsonb_agg(to_jsonb(b) order by b.category) from best b), '[]'::jsonb),
    'reviewed', coalesce((select jsonb_agg(to_jsonb(y) order by y.published_at desc) from yr y), '[]'::jsonb),
    'completed', coalesce((select jsonb_agg(to_jsonb(d) order by d.completed_at desc) from done d), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

-- -----------------------------------------------------------------------------
-- 個人統計（期間指定: p_from 以降。null で全期間）
-- -----------------------------------------------------------------------------
create or replace function public.get_user_stats(p_user uuid, p_from timestamptz default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_self boolean := p_user = (select auth.uid());
  v_from timestamptz := coalesce(p_from, '-infinity'::timestamptz);
  v_from_date date := case when p_from is null then '-infinity'::date else public.jst_date(p_from) end;
  v_result jsonb;
begin
  if not public.can_view_user_content(p_user) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  with rv as (
    select r.*, w.category, w.title as work_title, w.cover_image_url
    from public.reviews r join public.works w on w.id = r.work_id
    where r.user_id = p_user
      and (r.status = 'published' or (v_self and r.status = 'private'))
      and r.published_at >= v_from
  ),
  lib as (
    select l.*, w.category from public.library_items l join public.works w on w.id = l.work_id
    where l.user_id = p_user and l.created_at >= v_from
  ),
  done as (
    select l.*, w.category from public.library_items l join public.works w on w.id = l.work_id
    where l.user_id = p_user and l.completed_at >= v_from_date
  )
  select jsonb_build_object(
    'total_works', (select count(*) from lib),
    'review_count', (select count(*) from rv),
    'completed_count', (select count(*) from done),
    'avg_score', (select round(avg(overall_score), 2) from rv),
    'distribution', (select jsonb_agg(jsonb_build_object('score', s, 'count',
                       (select count(*) from rv where overall_score = s)) order by s)
                     from generate_series(0, 10) s),
    'by_category', coalesce((
      select jsonb_agg(jsonb_build_object('category', c.code, 'name', c.name,
               'works', (select count(*) from lib where lib.category = c.code),
               'reviews', (select count(*) from rv where rv.category = c.code),
               'completed', (select count(*) from done where done.category = c.code),
               'avg_score', (select round(avg(overall_score), 2) from rv where rv.category = c.code))
             order by c.sort_order)
      from public.categories c where c.is_active), '[]'::jsonb),
    'monthly', coalesce((
      select jsonb_agg(m order by m ->> 'month') from (
        select jsonb_build_object('month', month, 'reviews', sum(reviews), 'completed', sum(completed)) as m
        from (
          select to_char(published_at at time zone 'Asia/Tokyo', 'YYYY-MM') as month, 1 as reviews, 0 as completed from rv
          union all
          select to_char(completed_at, 'YYYY-MM'), 0, 1 from done
        ) x group by month
      ) y), '[]'::jsonb),
    'yearly', coalesce((
      select jsonb_agg(m order by (m ->> 'year')::int) from (
        select jsonb_build_object('year', year, 'reviews', sum(reviews), 'completed', sum(completed),
                                  'avg_score', round(sum(score_sum) / nullif(sum(reviews), 0), 2)) as m
        from (
          select extract(year from published_at at time zone 'Asia/Tokyo')::int as year, 1 as reviews, 0 as completed,
                 overall_score::numeric as score_sum from rv
          union all
          select extract(year from completed_at)::int, 0, 1, 0 from done
        ) x group by year
      ) y), '[]'::jsonb),
    'aspects', coalesce((
      select jsonb_agg(jsonb_build_object('aspect', a.code, 'name', a.name,
               'avg_score', (select round(avg(s.score), 2) from public.review_scores s join rv on rv.id = s.review_id
                             where s.aspect = a.code),
               'count', (select count(*) from public.review_scores s join rv on rv.id = s.review_id
                         where s.aspect = a.code))
             order by a.sort_order)
      from public.review_aspects a), '[]'::jsonb),
    'top_category', (select jsonb_build_object('category', c.code, 'name', c.name, 'count', count(*))
                     from rv join public.categories c on c.code = rv.category
                     group by c.code, c.name order by count(*) desc, c.code limit 1),
    'top_work', (select jsonb_build_object('work_id', work_id, 'title', work_title, 'category', category,
                                           'cover_image_url', cover_image_url, 'score', overall_score, 'review_id', id)
                 from rv order by overall_score desc, like_count desc, published_at limit 1)
  ) into v_result;
  return v_result;
end;
$$;

-- -----------------------------------------------------------------------------
-- コミュニティ統計（集計値のみ。個人は特定されない）
-- -----------------------------------------------------------------------------
create or replace function public.get_community_stats(p_from timestamptz default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'users', (select count(*) from public.profiles where suspended_at is null),
    'works', (select count(*) from public.works),
    'reviews', (select count(*) from public.reviews where status = 'published'
                  and published_at >= coalesce(p_from, '-infinity')),
    'library_items', (select count(*) from public.library_items where created_at >= coalesce(p_from, '-infinity')),
    'avg_score', (select round(avg(overall_score), 2) from public.reviews where status = 'published'
                    and published_at >= coalesce(p_from, '-infinity')),
    'active_users', (select count(distinct user_id) from public.reviews
                       where status = 'published' and published_at > now() - interval '30 days'),
    'reviews_this_month', (select count(*) from public.reviews where status = 'published'
                             and published_at >= (select range_start from public.period_range('month'))),
    'by_category', (select jsonb_agg(jsonb_build_object('category', c.code, 'name', c.name,
                      'works', (select count(*) from public.works w where w.category = c.code),
                      'reviews', (select count(*) from public.reviews r join public.works w on w.id = r.work_id
                                   where w.category = c.code and r.status = 'published'
                                     and r.published_at >= coalesce(p_from, '-infinity'))) order by c.sort_order)
                    from public.categories c where c.is_active),
    'distribution', (select jsonb_agg(jsonb_build_object('score', s, 'count',
                       (select count(*) from public.reviews where status = 'published' and overall_score = s
                          and published_at >= coalesce(p_from, '-infinity'))) order by s)
                     from generate_series(0, 10) s)
  );
$$;
