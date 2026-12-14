-- Centralized Coollects administration roles and read access for admin operations.
create table if not exists public.coollects_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.coollects_admins enable row level security;
revoke all on public.coollects_admins from anon, authenticated;
insert into public.coollects_admins(user_id) values ('772e842b-57ee-4298-b66a-c7d68ad2a872'::uuid) on conflict (user_id) do nothing;
create or replace function public.is_coollects_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.coollects_admins a where a.user_id = (select auth.uid())); $$;
revoke all on function public.is_coollects_admin() from public, anon;
grant execute on function public.is_coollects_admin() to authenticated;
do $$
declare t text;
begin
 foreach t in array array['profiles','collections','items','collection_items','scan_quotas','user_follows','item_likes','push_subscriptions','push_delivery_claims','user_contact_numbers','item_comments','user_announcements_seen','bulk_import_jobs','bulk_import_items','recognition_cache','recognition_jobs','item_inventory','collection_likes','community_ranking_entries','community_ranking_awards','coollects_banners'] loop
  execute format('drop policy if exists "coollects admins read all" on public.%I', t);
  execute format('create policy "coollects admins read all" on public.%I for select to authenticated using ((select public.is_coollects_admin()))', t);
 end loop;
end $$;
drop policy if exists "active banners are public" on public.coollects_banners;
drop policy if exists "coollects admin manages banners" on public.coollects_banners;
create policy "active banners are public" on public.coollects_banners for select to anon, authenticated using (is_active or (select public.is_coollects_admin()));
create policy "coollects admin manages banners" on public.coollects_banners for all to authenticated using ((select public.is_coollects_admin())) with check ((select public.is_coollects_admin()));
drop policy if exists "coollects admin uploads banners" on storage.objects;
drop policy if exists "coollects admin updates banners" on storage.objects;
drop policy if exists "coollects admin deletes banners" on storage.objects;
create policy "coollects admin uploads banners" on storage.objects for insert to authenticated with check (bucket_id='coollects-banners' and (select public.is_coollects_admin()));
create policy "coollects admin updates banners" on storage.objects for update to authenticated using (bucket_id='coollects-banners' and (select public.is_coollects_admin())) with check (bucket_id='coollects-banners' and (select public.is_coollects_admin()));
create policy "coollects admin deletes banners" on storage.objects for delete to authenticated using (bucket_id='coollects-banners' and (select public.is_coollects_admin()));
