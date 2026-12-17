-- Private personal agenda preferences. Event ingestion and public.events stay unchanged.
create table public.event_preferences (
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  kind text not null check (kind in ('saved', 'going')),
  created_at timestamptz not null default now(),
  primary key (user_id, event_id, kind)
);
create index event_preferences_event_id_idx on public.event_preferences (event_id);
alter table public.event_preferences enable row level security;
revoke all on public.event_preferences from public, anon, authenticated;
grant select, insert, delete on public.event_preferences to authenticated;
grant select, insert, delete on public.event_preferences to service_role;
create policy event_preferences_select_own on public.event_preferences for select to authenticated
  using ((select auth.uid()) = user_id);
create policy event_preferences_insert_own on public.event_preferences for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy event_preferences_delete_own on public.event_preferences for delete to authenticated
  using ((select auth.uid()) = user_id);
