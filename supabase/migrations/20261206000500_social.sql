-- =============================================================================
-- 05 social: いいね・コメント・フォロー・通知
-- =============================================================================

-- -----------------------------------------------------------------------------
-- review_likes
-- -----------------------------------------------------------------------------
create table public.review_likes (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  review_id  uuid not null references public.reviews (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- 同じユーザーが同じレビューに重複していいねできない
  primary key (user_id, review_id)
);
create index review_likes_review_idx on public.review_likes (review_id);
create index review_likes_user_idx on public.review_likes (user_id, created_at desc);

create or replace function public.review_likes_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
  v_status public.review_status;
begin
  select user_id, status into v_owner, v_status from public.reviews where id = new.review_id;
  if v_owner is null or v_status <> 'published' then
    raise exception 'review not found' using errcode = 'P0002';
  end if;
  if v_owner = new.user_id then
    raise exception 'cannot like own review' using errcode = '23514', hint = '自分のレビューにはいいねできません';
  end if;
  if public.is_blocked_between(v_owner, new.user_id) then
    raise exception 'blocked' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger review_likes_check
  before insert on public.review_likes
  for each row execute function public.review_likes_check();

create or replace function public.review_likes_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.reviews set like_count = like_count + 1 where id = new.review_id;
  else
    update public.reviews set like_count = greatest(like_count - 1, 0) where id = old.review_id;
  end if;
  return null;
end;
$$;

create trigger review_likes_count
  after insert or delete on public.review_likes
  for each row execute function public.review_likes_count();

-- -----------------------------------------------------------------------------
-- comments（parent_id で 1 階層の返信に対応）
-- -----------------------------------------------------------------------------
create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  review_id  uuid not null references public.reviews (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  parent_id  uuid references public.comments (id) on delete cascade,
  body       text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index comments_review_idx on public.comments (review_id, created_at);
create index comments_parent_idx on public.comments (parent_id);
create index comments_user_idx on public.comments (user_id, created_at desc);

create trigger comments_set_updated_at
  before update on public.comments
  for each row execute function public.set_updated_at();

create or replace function public.comments_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner  uuid;
  v_status public.review_status;
  v_parent public.comments;
begin
  select user_id, status into v_owner, v_status from public.reviews where id = new.review_id;
  if v_owner is null or v_status <> 'published' then
    raise exception 'review not found' using errcode = 'P0002';
  end if;
  if public.is_blocked_between(v_owner, new.user_id) then
    raise exception 'blocked' using errcode = '42501';
  end if;
  if new.parent_id is not null then
    select * into v_parent from public.comments where id = new.parent_id;
    if v_parent.id is null or v_parent.review_id <> new.review_id then
      raise exception 'invalid parent comment' using errcode = '22023';
    end if;
    -- 返信への返信は親コメントへの返信として扱う（1 階層）
    if v_parent.parent_id is not null then
      new.parent_id := v_parent.parent_id;
    end if;
  end if;
  return new;
end;
$$;

create trigger comments_check
  before insert on public.comments
  for each row execute function public.comments_check();

create or replace function public.comments_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.reviews set comment_count = comment_count + 1 where id = new.review_id;
  else
    update public.reviews
      set comment_count = (select count(*) from public.comments where review_id = old.review_id)
      where id = old.review_id;
  end if;
  return null;
end;
$$;

create trigger comments_count
  after insert or delete on public.comments
  for each row execute function public.comments_count();

-- -----------------------------------------------------------------------------
-- follows
-- -----------------------------------------------------------------------------
create table public.follows (
  follower_id  uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index follows_following_idx on public.follows (following_id, created_at desc);

create or replace function public.follows_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_blocked_between(new.follower_id, new.following_id) then
    raise exception 'blocked' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger follows_check
  before insert on public.follows
  for each row execute function public.follows_check();

-- ブロックしたらお互いのフォローを解除する
create or replace function public.user_blocks_cleanup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.follows
  where (follower_id = new.blocker_id and following_id = new.blocked_id)
     or (follower_id = new.blocked_id and following_id = new.blocker_id);
  return null;
end;
$$;

create trigger user_blocks_cleanup
  after insert on public.user_blocks
  for each row execute function public.user_blocks_cleanup();

-- フォロー数・フォロワー数・レビュー数などのカウント（非公開ユーザーでも件数のみ表示）
create or replace function public.get_profile_counts(p_id uuid)
returns table (followers int, following int, reviews int, avg_score numeric, library int, completed int)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*)::int from public.follows where following_id = p_id),
    (select count(*)::int from public.follows where follower_id = p_id),
    (select count(*)::int from public.reviews where user_id = p_id and status = 'published'),
    (select round(avg(overall_score), 2) from public.reviews where user_id = p_id and status = 'published'),
    (select count(*)::int from public.library_items where user_id = p_id),
    (select count(*)::int from public.library_items where user_id = p_id and status = 'completed');
$$;

-- -----------------------------------------------------------------------------
-- notifications
-- -----------------------------------------------------------------------------
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  actor_id   uuid references public.profiles (id) on delete cascade,
  type       public.notification_type not null,
  review_id  uuid references public.reviews (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  -- 汎用の対象 ID（将来の通知種別用）
  target_id  uuid,
  title      text check (char_length(title) <= 100),
  body       text check (char_length(body) <= 1000),
  link       text check (link ~ '^/[A-Za-z0-9/_\-?=&.%]*$'),
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create or replace function public.create_notification(
  p_user uuid, p_actor uuid, p_type public.notification_type,
  p_review uuid default null, p_comment uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user is null or p_user = p_actor then
    return;
  end if;
  -- ミュート・ブロック中の相手からの通知は作成しない
  if exists (select 1 from public.user_mutes where muter_id = p_user and muted_id = p_actor)
     or public.is_blocked_between(p_user, p_actor) then
    return;
  end if;
  -- 同じ操作の取り消し→再実行で通知が重複しないようにする
  if p_type in ('follow', 'review_like') and exists (
    select 1 from public.notifications
    where user_id = p_user and actor_id = p_actor and type = p_type
      and review_id is not distinct from p_review and created_at > now() - interval '1 day') then
    return;
  end if;
  insert into public.notifications (user_id, actor_id, type, review_id, comment_id)
  values (p_user, p_actor, p_type, p_review, p_comment);
end;
$$;

create or replace function public.notify_follow()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.create_notification(new.following_id, new.follower_id, 'follow');
  return null;
end;
$$;
create trigger follows_notify after insert on public.follows
  for each row execute function public.notify_follow();

create or replace function public.notify_like()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.create_notification(
    (select user_id from public.reviews where id = new.review_id), new.user_id, 'review_like', new.review_id);
  return null;
end;
$$;
create trigger review_likes_notify after insert on public.review_likes
  for each row execute function public.notify_like();

create or replace function public.notify_comment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_review_owner uuid := (select user_id from public.reviews where id = new.review_id);
  v_parent_owner uuid;
begin
  if new.parent_id is not null then
    v_parent_owner := (select user_id from public.comments where id = new.parent_id);
    perform public.create_notification(v_parent_owner, new.user_id, 'comment_reply', new.review_id, new.id);
  end if;
  if v_parent_owner is distinct from v_review_owner then
    perform public.create_notification(v_review_owner, new.user_id, 'review_comment', new.review_id, new.id);
  end if;
  return null;
end;
$$;
create trigger comments_notify after insert on public.comments
  for each row execute function public.notify_comment();

-- 運営からのお知らせ（管理者のみ）
create or replace function public.broadcast_announcement(p_title text, p_body text, p_link text default null)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  insert into public.notifications (user_id, actor_id, type, title, body, link)
  select p.id, (select auth.uid()), 'system', left(p_title, 100), left(p_body, 1000), nullif(p_link, '')
  from public.profiles p
  where p.suspended_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.create_notification(uuid, uuid, public.notification_type, uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.broadcast_announcement(text, text, text) from public, anon;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.review_likes enable row level security;
alter table public.comments enable row level security;
alter table public.follows enable row level security;
alter table public.notifications enable row level security;

create policy "likes visible with review" on public.review_likes
  for select using (
    user_id = (select auth.uid())
    or (public.can_view_user_content(user_id) and public.can_view_review(review_id))
  );
create policy "users like as themselves" on public.review_likes
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_active_user()) and public.can_view_review(review_id));
create policy "users unlike as themselves" on public.review_likes
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "comments visible with review" on public.comments
  for select using (public.can_view_review(review_id));
create policy "users comment as themselves" on public.comments
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_active_user()) and public.can_view_review(review_id));
create policy "users edit own comments" on public.comments
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and (select public.is_active_user()));
-- コメント投稿者・レビュー投稿者・管理者が削除できる
create policy "authors, review owners or admins delete comments" on public.comments
  for delete to authenticated using (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or exists (select 1 from public.reviews r where r.id = review_id and r.user_id = (select auth.uid()))
  );
revoke update on public.comments from anon, authenticated;
grant update (body) on public.comments to authenticated;

create policy "follows visible per privacy" on public.follows
  for select using (
    follower_id = (select auth.uid()) or following_id = (select auth.uid())
    or (public.can_view_user_content(follower_id) and public.can_view_user_content(following_id))
  );
create policy "users follow as themselves" on public.follows
  for insert to authenticated
  with check (follower_id = (select auth.uid()) and (select public.is_active_user()));
create policy "users unfollow as themselves" on public.follows
  for delete to authenticated using (follower_id = (select auth.uid()));

create policy "users see own notifications" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "users mark own notifications" on public.notifications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "users delete own notifications" on public.notifications
  for delete to authenticated using (user_id = (select auth.uid()));
revoke update on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

-- コメントのレート制限
create or replace function public.comments_rate_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.enforce_rate_limit('comments', 'user_id', 10, interval '1 minute');
  return new;
end;
$$;
create trigger comments_rate_limit before insert on public.comments
  for each row execute function public.comments_rate_limit();
