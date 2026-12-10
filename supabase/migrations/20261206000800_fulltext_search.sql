-- ============================================================================
-- 日本語全文検索（PGroonga）
--   * 検索用テキストを NFKC 正規化（全角/半角・大文字/小文字・ひらがな/カタカナ・
--     長音/ハイフンの統一）して保存する。検索語も同じ正規化をかけるため、
--     「ﾈｵﾝ」「ねおん」「ネオン」はいずれも同じ作品にヒットする。
--   * MeCab（TokenMecab）による形態素解析インデックスで語単位の一致を判定し、
--     関連度の高い順に並べる（TokenMecab が無い環境では TokenBigram に切り替える）。
--   * 空白区切りの複数語は AND 検索。部分一致（全語を含む）も必ずヒットさせる。
--   * 英数字のみの検索語は pg_trgm の類似度で表記ゆれ（タイポ）も拾う。
-- ============================================================================

create extension if not exists pgroonga with schema extensions;

create or replace function public.search_normalize(p_text text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select btrim(regexp_replace(
    extensions.pgroonga_normalize(coalesce(p_text, ''),
      'NormalizerNFKC150("unify_kana", true, "unify_hyphen_and_prolonged_sound_mark", true)'),
    '\s+', ' ', 'g'));
$$;

create or replace function public.refresh_work_search_text(p_work_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.works w
  set search_text = public.search_normalize(concat_ws(' ',
        w.title, w.original_title, array_to_string(w.aliases, ' '),
        (select string_agg(c.name, ' ') from public.work_creators wc
           join public.creators c on c.id = wc.creator_id where wc.work_id = w.id),
        (select string_agg(g.name, ' ') from public.work_genres wg
           join public.genres g on g.id = wg.genre_id where wg.work_id = w.id),
        (select string_agg(t.name, ' ') from public.work_tags wt
           join public.tags t on t.id = wt.tag_id where wt.work_id = w.id)))
  where w.id = p_work_id;
$$;
revoke execute on function public.refresh_work_search_text(uuid) from public, anon, authenticated;

select public.refresh_work_search_text(id) from public.works;

-- 形態素解析（TokenMecab）が使えない PGroonga ビルドでは N-gram（TokenBigram）で作成する。
-- どちらでも検索語と本文は同じトークナイザで分割されるため結果は一貫し、部分一致の判定は別途行う。
do $$
begin
  begin
    execute $sql$
      create index works_search_pgroonga_idx on public.works
        using pgroonga (search_text extensions.pgroonga_text_full_text_search_ops_v2)
        with (tokenizer = 'TokenMecab')
    $sql$;
  exception when others then
    raise notice 'TokenMecab is unavailable (%); falling back to TokenBigram', sqlerrm;
    execute $sql$
      create index works_search_pgroonga_idx on public.works
        using pgroonga (search_text extensions.pgroonga_text_full_text_search_ops_v2)
        with (tokenizer = 'TokenBigram')
    $sql$;
  end;
end;
$$;

-- PGroonga 演算子はインデックス経由で評価したときのみトークナイザ設定が確実に
-- 反映されるため、形態素一致は専用関数でインデックススキャンを強制して求める。
create or replace function public.search_work_ids_fulltext(p_q text)
returns setof uuid
language sql
stable
security invoker
set search_path = ''
set enable_seqscan = off
as $$
  select w.id from public.works w
  where w.search_text operator(extensions.&@~) extensions.pgroonga_query_escape(public.search_normalize(p_q));
$$;

create or replace function public.search_works(
  p_q        text default null,
  p_category text default null,
  p_genre    text default null,   -- genres.slug
  p_tag      text default null,   -- tags.slug
  p_creator  text default null,
  p_year     int default null,
  p_sort     text default 'popular', -- popular / rating / newest / added / title / relevance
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
  with q as (
    select n as norm,
           array(select t from unnest(string_to_array(n, ' ')) t where t <> '' limit 8) as terms
    from (select nullif(public.search_normalize(left(p_q, 100)), '') as n) x
  ),
  morph as materialized (
    select fid from q, lateral public.search_work_ids_fulltext(q.norm) fid where q.norm is not null
  ),
  filtered as (
    select w.*, coalesce(s.review_count, 0) as rc, s.score_avg as sa, coalesce(s.library_count, 0) as lc,
           case
             when q.norm is null then 0
             when w.search_text like '%' || q.norm || '%' then 3            -- 語順どおりの完全な部分一致
             when w.id in (select fid from morph) then 2                     -- 形態素一致
             when not exists (select 1 from unnest(q.terms) t
                              where strpos(w.search_text, t) = 0) then 1     -- 全語を含む
             else 0
           end as match_rank
    from public.works w
    cross join q
    left join public.work_stats s on s.work_id = w.id
    where (p_category is null or w.category = p_category)
      and (q.norm is null
           or w.id in (select fid from morph)
           or not exists (select 1 from unnest(q.terms) t where strpos(w.search_text, t) = 0)
           or (q.norm ~ '^[ -~]+$' and q.norm operator(extensions.<%) w.search_text))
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
  cross join q
  order by
    case when p_sort = 'relevance' then f.match_rank end desc,
    case when p_sort = 'popular' then f.lc + f.rc end desc nulls last,
    case when p_sort = 'rating' then f.sa end desc nulls last,
    case when p_sort = 'rating' then f.rc end desc,
    case when p_sort = 'newest' then f.release_date end desc nulls last,
    case when p_sort = 'added' then f.created_at end desc,
    case when p_sort = 'title' then f.title end asc,
    f.match_rank desc,
    case when q.norm is not null then extensions.word_similarity(q.norm, f.search_text) end desc nulls last,
    f.lc + f.rc desc,
    f.created_at desc
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$$;
