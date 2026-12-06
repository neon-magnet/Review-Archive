-- ============================================================================
-- 通知のリアルタイム配信（Supabase Realtime / postgres_changes）
--   Realtime は購読者の権限で RLS を評価するため、本人宛ての通知だけが配信される。
-- ============================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
    ) then
      alter publication supabase_realtime add table public.notifications;
    end if;
  end if;
end;
$$;
