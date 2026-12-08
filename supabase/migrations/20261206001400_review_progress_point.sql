-- =============================================================================
-- 進捗連動のネタバレ回避
--   reviews.progress_point : 何話・何巻（categories.progress_unit）時点の感想か。null は「最後まで」
--   閲覧者のライブラリの進捗（library_items.progress_current）より先の時点のレビューは、
--   アプリ側（src/lib/progress-gate.ts）で本文を伏せる
-- =============================================================================

alter table public.reviews
  add column progress_point int check (progress_point between 1 and 1000000);

grant update (progress_point) on public.reviews to authenticated;

-- -----------------------------------------------------------------------------
-- RPC: レビューの保存（progress_point に対応）
--   p_review: { title, body, overall_score, is_spoiler, progress_point, status }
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
  v_unit   text;
  v_point  int := nullif(p_review ->> 'progress_point', '')::int;
begin
  if v_uid is null or not public.is_active_user() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if cardinality(coalesce(p_tags, '{}')) > 10 then
    raise exception 'too many tags' using errcode = '22023';
  end if;

  -- 進捗の単位がないカテゴリ（映画など）では時点を記録しない
  select c.progress_unit into v_unit
  from public.works w join public.categories c on c.code = w.category
  where w.id = p_work_id;
  if v_unit is null then
    v_point := null;
  end if;

  select id into v_id from public.reviews where user_id = v_uid and work_id = p_work_id;

  if v_id is null then
    insert into public.reviews (user_id, work_id, title, body, overall_score, is_spoiler, progress_point, status)
    values (v_uid, p_work_id,
            nullif(trim(p_review ->> 'title'), ''),
            coalesce(p_review ->> 'body', ''),
            (p_review ->> 'overall_score')::smallint,
            coalesce((p_review ->> 'is_spoiler')::boolean, false),
            v_point,
            v_status)
    returning id into v_id;
  else
    update public.reviews set
      title         = nullif(trim(p_review ->> 'title'), ''),
      body          = coalesce(p_review ->> 'body', ''),
      overall_score = (p_review ->> 'overall_score')::smallint,
      is_spoiler     = coalesce((p_review ->> 'is_spoiler')::boolean, false),
      progress_point = v_point,
      status         = v_status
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
  --   途中時点の感想なら「進行中」としてその時点の進捗を、そうでなければ「完了」として記録する
  if v_status = 'published' then
    insert into public.library_items (user_id, work_id, status, progress_current)
    values (v_uid, p_work_id,
            case when v_point is null then 'completed' else 'in_progress' end::public.library_status,
            v_point)
    on conflict (user_id, work_id) do nothing;
  end if;

  return v_id;
end;
$$;

revoke execute on function public.save_review(uuid, jsonb, jsonb, text[]) from public, anon;
