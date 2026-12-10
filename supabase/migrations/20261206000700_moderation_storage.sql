-- =============================================================================
-- 07 moderation / storage: 通報・管理者機能・画像ストレージ
-- =============================================================================

create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type public.report_target not null,
  target_id   uuid not null,
  reason      text not null check (reason in ('spam', 'harassment', 'spoiler', 'inappropriate', 'copyright', 'other')),
  details     text check (char_length(details) <= 1000),
  status      public.report_status not null default 'open',
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  resolution_note text check (char_length(resolution_note) <= 1000),
  created_at  timestamptz not null default now()
);
-- 同じ対象への未対応の通報は 1 人 1 件まで
create unique index reports_open_unique on public.reports (reporter_id, target_type, target_id) where status = 'open';
create index reports_status_idx on public.reports (status, created_at desc);

alter table public.reports enable row level security;
create policy "reporters and admins see reports" on public.reports
  for select to authenticated using (reporter_id = (select auth.uid()) or (select public.is_admin()));
create policy "users report as themselves" on public.reports
  for insert to authenticated
  with check (reporter_id = (select auth.uid()) and status = 'open' and resolved_by is null
              and (select public.is_active_user()));
create policy "admins resolve reports" on public.reports
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

revoke update on public.reports from anon, authenticated;
grant update (status, resolved_by, resolved_at, resolution_note) on public.reports to authenticated;

create or replace function public.reports_rate_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.enforce_rate_limit('reports', 'reporter_id', 20, interval '1 hour');
  return new;
end;
$$;
create trigger reports_rate_limit before insert on public.reports
  for each row execute function public.reports_rate_limit();

-- -----------------------------------------------------------------------------
-- 管理者 RPC（すべて is_admin() を確認する security definer 関数）
-- -----------------------------------------------------------------------------
create or replace function public.admin_list_users(p_q text default null, p_limit int default 50, p_offset int default 0)
returns table (
  id uuid, username text, display_name text, email text, role public.user_role,
  suspended_at timestamptz, suspended_reason text, created_at timestamptz, last_sign_in_at timestamptz,
  review_count bigint, report_count bigint, total_count bigint
)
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
  select p.id, p.username, p.display_name, u.email::text, p.role, p.suspended_at, p.suspended_reason,
         p.created_at, u.last_sign_in_at,
         (select count(*) from public.reviews r where r.user_id = p.id),
         (select count(*) from public.reports rp where rp.target_type = 'user' and rp.target_id = p.id and rp.status = 'open'),
         count(*) over ()
  from public.profiles p
  join auth.users u on u.id = p.id
  where p_q is null or p.username ilike '%' || p_q || '%' or p.display_name ilike '%' || p_q || '%'
        or u.email ilike '%' || p_q || '%'
  order by p.created_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end;
$$;

create or replace function public.admin_set_suspension(p_user uuid, p_suspend boolean, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  if p_user = (select auth.uid()) then
    raise exception 'cannot suspend yourself' using errcode = '22023';
  end if;
  update public.profiles set
    suspended_at = case when p_suspend then now() else null end,
    suspended_reason = case when p_suspend then left(p_reason, 500) else null end
  where id = p_user;
end;
$$;

create or replace function public.admin_usage_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'suspended_users', (select count(*) from public.profiles where suspended_at is not null),
    'new_users_7d', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'works', (select count(*) from public.works),
    'sample_works', (select count(*) from public.works where is_sample),
    'external_works', (select count(*) from public.works where external_source is not null),
    'reviews', (select count(*) from public.reviews),
    'published_reviews', (select count(*) from public.reviews where status = 'published'),
    'reviews_7d', (select count(*) from public.reviews where created_at > now() - interval '7 days'),
    'comments', (select count(*) from public.comments),
    'comments_7d', (select count(*) from public.comments where created_at > now() - interval '7 days'),
    'likes', (select count(*) from public.review_likes),
    'library_items', (select count(*) from public.library_items),
    'open_reports', (select count(*) from public.reports where status = 'open'),
    'tags', (select count(*) from public.tags),
    'daily', (select jsonb_agg(jsonb_build_object('date', d::date,
                'reviews', (select count(*) from public.reviews r where public.jst_date(r.created_at) = d::date),
                'users', (select count(*) from public.profiles p where public.jst_date(p.created_at) = d::date)) order by d)
              from generate_series(public.jst_date(now()) - 13, public.jst_date(now()), interval '1 day') d)
  );
end;
$$;

-- 通報対象のプレビュー（管理画面用）
create or replace function public.admin_list_reports(p_status public.report_status default 'open', p_limit int default 50)
returns table (
  id uuid, target_type public.report_target, target_id uuid, reason text, details text, status public.report_status,
  created_at timestamptz, reporter_username text, target_preview text, target_link text, target_owner_id uuid
)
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
  select rp.id, rp.target_type, rp.target_id, rp.reason, rp.details, rp.status, rp.created_at, p.username,
         case rp.target_type
           when 'review' then (select left(coalesce(r.title || ': ', '') || r.body, 200) from public.reviews r where r.id = rp.target_id)
           when 'comment' then (select left(c.body, 200) from public.comments c where c.id = rp.target_id)
           when 'user' then (select u.username || ' / ' || u.display_name from public.profiles u where u.id = rp.target_id)
           when 'work' then (select w.title from public.works w where w.id = rp.target_id)
         end,
         case rp.target_type
           when 'review' then '/reviews/' || rp.target_id
           when 'comment' then (select '/reviews/' || c.review_id || '#comment-' || c.id from public.comments c where c.id = rp.target_id)
           when 'user' then '/users/' || rp.target_id
           when 'work' then '/works/' || rp.target_id
         end,
         case rp.target_type
           when 'review' then (select r.user_id from public.reviews r where r.id = rp.target_id)
           when 'comment' then (select c.user_id from public.comments c where c.id = rp.target_id)
           when 'user' then rp.target_id
           when 'work' then (select w.created_by from public.works w where w.id = rp.target_id)
         end
  from public.reports rp
  join public.profiles p on p.id = rp.reporter_id
  where rp.status = p_status
  order by rp.created_at desc
  limit least(greatest(p_limit, 1), 200);
end;
$$;

revoke execute on function public.admin_list_users(text, int, int) from public, anon;
revoke execute on function public.admin_set_suspension(uuid, boolean, text) from public, anon;
revoke execute on function public.admin_usage_stats() from public, anon;
revoke execute on function public.admin_list_reports(public.report_status, int) from public, anon;

-- -----------------------------------------------------------------------------
-- Storage
--   avatars / covers: 公開バケット（URL で表示）
--   review-images: 非公開バケット。レビューを閲覧できる人だけが署名付き URL を発行できる
--   いずれも <user_id>/ 以下にのみアップロード可能。サイズ・MIME はバケット設定で制限
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true, 2 * 1024 * 1024, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('covers', 'covers', true, 5 * 1024 * 1024, array['image/jpeg', 'image/png', 'image/webp']),
  ('review-images', 'review-images', false, 5 * 1024 * 1024, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "public image buckets are readable" on storage.objects
  for select using (bucket_id in ('avatars', 'covers'));

create policy "users upload to own folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('avatars', 'covers', 'review-images')
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_active_user())
  );
create policy "users update own files" on storage.objects
  for update to authenticated
  using (bucket_id in ('avatars', 'covers', 'review-images') and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('avatars', 'covers', 'review-images') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "users delete own files" on storage.objects
  for delete to authenticated
  using (bucket_id in ('avatars', 'covers', 'review-images') and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "review images follow review visibility" on storage.objects
  for select using (
    bucket_id = 'review-images'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1 from public.review_images ri
        where ri.storage_path = name and public.can_view_review(ri.review_id)
      )
    )
  );
