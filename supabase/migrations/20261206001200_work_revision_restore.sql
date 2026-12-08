-- ============================================================================
-- 作品を過去の版に戻す（編集権限のあるユーザー: 登録者または管理者）
--   指定した版のスナップショットを save_work で保存し直し、その保存を
--   「差し戻し（restore）」として履歴に記録する。
-- ============================================================================
alter table public.work_revisions drop constraint work_revisions_action_check;
alter table public.work_revisions add constraint work_revisions_action_check
  check (action in ('create', 'update', 'merge', 'restore'));

create or replace function public.restore_work_revision(p_revision_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rev       public.work_revisions;
  v_snap      jsonb;
  v_genre_ids uuid[];
  v_tags      text[];
  v_new_id    uuid;
begin
  select * into v_rev from public.work_revisions where id = p_revision_id;
  if v_rev.id is null then
    raise exception 'revision not found' using errcode = 'P0002';
  end if;
  if not public.can_edit_work(v_rev.work_id) then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  v_snap := v_rev.snapshot;
  if public.work_snapshot(v_rev.work_id) = v_snap then
    raise exception 'already current' using errcode = '22023', hint = '現在の内容と同じです';
  end if;

  -- ジャンル・タグは名前で保存しているため ID に戻す（削除済みのジャンルは無視）
  select coalesce(array_agg(g.id), '{}') into v_genre_ids
  from public.genres g
  where g.name in (select jsonb_array_elements_text(coalesce(v_snap -> 'genres', '[]'::jsonb)));
  select coalesce(array_agg(t), '{}') into v_tags
  from jsonb_array_elements_text(coalesce(v_snap -> 'tags', '[]'::jsonb)) t;

  perform public.save_work(
    v_rev.work_id,
    jsonb_build_object(
      'category', v_snap ->> 'category',
      'title', v_snap ->> 'title',
      'original_title', v_snap ->> 'original_title',
      'aliases', coalesce(v_snap -> 'aliases', '[]'::jsonb),
      'description', v_snap ->> 'description',
      'cover_image_url', v_snap ->> 'cover_image_url',
      'release_date', v_snap ->> 'release_date',
      'status', v_snap ->> 'status',
      'metadata', coalesce(v_snap -> 'metadata', '{}'::jsonb)),
    coalesce(v_snap -> 'creators', '[]'::jsonb),
    v_genre_ids,
    v_tags);

  -- save_work が記録した最新の版を「差し戻し」に書き換える
  select id into v_new_id from public.work_revisions
   where work_id = v_rev.work_id order by created_at desc limit 1;
  update public.work_revisions
     set action = 'restore',
         note = left(format('%s の版に戻しました',
                            to_char(v_rev.created_at at time zone 'Asia/Tokyo', 'YYYY/MM/DD HH24:MI')), 500)
   where id = v_new_id;
end;
$$;
revoke execute on function public.restore_work_revision(uuid) from public, anon;
grant execute on function public.restore_work_revision(uuid) to authenticated;
