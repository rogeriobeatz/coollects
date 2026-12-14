-- Simple owner-managed JPG banners for the Coollects home carousel.
create table if not exists public.coollects_banners (
 id uuid primary key default gen_random_uuid(),
 image_path text not null,
 target_url text not null check (target_url ~* '^https?://'),
 sort_order integer not null default 0,
 is_active boolean not null default true,
 created_at timestamptz not null default now()
);
alter table public.coollects_banners enable row level security;
drop policy if exists "active banners are public" on public.coollects_banners;
create policy "active banners are public" on public.coollects_banners
 for select to anon, authenticated using (is_active or (select auth.uid())='772e842b-57ee-4298-b66a-c7d68ad2a872'::uuid);
drop policy if exists "coollects admin manages banners" on public.coollects_banners;
create policy "coollects admin manages banners" on public.coollects_banners
 for all to authenticated using ((select auth.uid())='772e842b-57ee-4298-b66a-c7d68ad2a872'::uuid)
 with check ((select auth.uid())='772e842b-57ee-4298-b66a-c7d68ad2a872'::uuid);
grant select on public.coollects_banners to anon, authenticated;
grant insert, update, delete on public.coollects_banners to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('coollects-banners','coollects-banners',true,5242880,array['image/jpeg'])
on conflict(id) do update set public=true,file_size_limit=5242880,allowed_mime_types=array['image/jpeg'];
drop policy if exists "public can read coollects banners" on storage.objects;
create policy "public can read coollects banners" on storage.objects for select to anon,authenticated using(bucket_id='coollects-banners');
drop policy if exists "coollects admin uploads banners" on storage.objects;
create policy "coollects admin uploads banners" on storage.objects for insert to authenticated with check(bucket_id='coollects-banners' and (select auth.uid())='772e842b-57ee-4298-b66a-c7d68ad2a872'::uuid);
drop policy if exists "coollects admin updates banners" on storage.objects;
create policy "coollects admin updates banners" on storage.objects for update to authenticated using(bucket_id='coollects-banners' and (select auth.uid())='772e842b-57ee-4298-b66a-c7d68ad2a872'::uuid) with check(bucket_id='coollects-banners' and (select auth.uid())='772e842b-57ee-4298-b66a-c7d68ad2a872'::uuid);
drop policy if exists "coollects admin deletes banners" on storage.objects;
create policy "coollects admin deletes banners" on storage.objects for delete to authenticated using(bucket_id='coollects-banners' and (select auth.uid())='772e842b-57ee-4298-b66a-c7d68ad2a872'::uuid);
