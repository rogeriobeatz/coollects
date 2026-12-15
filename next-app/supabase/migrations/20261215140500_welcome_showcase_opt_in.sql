-- Public items only appear in the welcome gallery after the owner opts in.
alter table public.items add column if not exists welcome_featured boolean not null default false;
create index if not exists welcome_nominations on public.items(created_at desc)
 where welcome_featured and is_public and photo_path is not null;
