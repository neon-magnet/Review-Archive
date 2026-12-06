-- ============================================================================
-- アカウント削除（本人のみ）
--   auth.users を削除すると profiles 以下（レビュー・コメント・いいね・ライブラリ・
--   フォロー・通知など）が外部キーの on delete cascade で削除される。
--   作品・編集履歴・通報の処理者などの参照は on delete set null で匿名化される。
--   ストレージ上のアバター・レビュー画像はサーバーアクション側で本人権限で削除する。
-- ============================================================================
create or replace function public.delete_my_account(p_confirm_username text, p_dry_run boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := (select auth.uid());
  v_prof public.profiles;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  select * into v_prof from public.profiles where id = v_uid;
  if v_prof.id is null then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;
  -- 誤操作防止: 自分のユーザー名の入力を必須にする
  if lower(coalesce(p_confirm_username, '')) <> lower(v_prof.username) then
    raise exception 'confirmation mismatch' using errcode = '22023', hint = 'ユーザー名が一致しません';
  end if;
  -- 運営不在を防ぐため、最後の管理者は削除できない
  if v_prof.role = 'admin' and not exists (
       select 1 from public.profiles where role = 'admin' and id <> v_uid and suspended_at is null) then
    raise exception 'last admin' using errcode = '42501', hint = '他に管理者がいないため削除できません';
  end if;

  -- p_dry_run: 削除できるかだけを確認する（画像削除の前に呼ぶ）
  if p_dry_run then
    return;
  end if;
  delete from auth.users where id = v_uid;
end;
$$;
revoke execute on function public.delete_my_account(text, boolean) from public, anon;
grant execute on function public.delete_my_account(text, boolean) to authenticated;
