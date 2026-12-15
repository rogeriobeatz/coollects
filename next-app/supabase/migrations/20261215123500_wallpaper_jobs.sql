-- One complimentary wallpaper reservation per account, across devices and server instances.
create table public.wallpaper_jobs (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 item_id uuid references public.items(id) on delete set null,
 attempt uuid not null unique,
 state text not null check (state in ('submitting','pending','ready','failed','unknown')),
 provider_task text,
 asset_path text,
 created_at timestamptz not null default now(),
 completed_at timestamptz,
 check (state <> 'ready' or (asset_path is not null and completed_at is not null))
);
alter table public.wallpaper_jobs enable row level security;
revoke all on public.wallpaper_jobs from public, anon, authenticated;
grant select, insert, update, delete on public.wallpaper_jobs to service_role;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('coollects-wallpapers','coollects-wallpapers',false,4100000,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
