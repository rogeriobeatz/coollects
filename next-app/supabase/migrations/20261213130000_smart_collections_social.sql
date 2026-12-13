-- Automatic collections are first-class collection records. Their memberships are
-- maintained from item metadata, while collection privacy and likes stay persistent.
alter table public.collections
  alter column is_public set default true,
  add column if not exists is_automatic boolean not null default false,
  add column if not exists smart_key text,
  add column if not exists smart_field text,
  add column if not exists smart_value text;

alter table public.collections
  drop constraint if exists collections_smart_metadata_check;
alter table public.collections
  add constraint collections_smart_metadata_check check (
    (not is_automatic and smart_key is null and smart_field is null and smart_value is null)
    or
    (is_automatic and smart_key is not null and char_length(smart_key) <= 180
      and smart_field is not null
      and smart_field in ('manufacturer','brand','scale','series')
      and smart_value is not null and char_length(smart_value) between 1 and 70)
  );

create unique index if not exists collections_owner_smart_key
  on public.collections(owner_id, smart_key) where smart_key is not null;

create table if not exists public.collection_likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  collection_id uuid not null references public.collections(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id, collection_id)
);
create index if not exists collection_likes_collection_date
  on public.collection_likes(collection_id, created_at desc);

alter table public.collection_likes enable row level security;
revoke all on public.collection_likes from public, anon, authenticated;
grant select on public.collection_likes to anon, authenticated;
grant insert, delete on public.collection_likes to authenticated;
grant all on public.collection_likes to service_role;

drop policy if exists "links read" on public.collection_items;
create policy "links read" on public.collection_items for select to anon,authenticated
using (
  exists (select 1 from public.collections c where c.id=collection_id and (c.is_public or c.owner_id=(select auth.uid())))
  and exists (select 1 from public.items i where i.id=item_id)
);

drop policy if exists "collection likes visible" on public.collection_likes;
create policy "collection likes visible"
  on public.collection_likes for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.collections c
      where c.id = collection_id and (c.is_public or c.owner_id = (select auth.uid()))
    )
  );

drop policy if exists "like public collections" on public.collection_likes;
create policy "like public collections"
  on public.collection_likes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.collections c
      where c.id = collection_id
        and c.is_public
        and c.owner_id <> (select auth.uid())
        and (
          not c.is_automatic
          or (
            select count(*)
            from public.collection_items ci
            join public.items i on i.id = ci.item_id
            where ci.collection_id = c.id and i.is_public
          ) >= 2
        )
    )
  );

drop policy if exists "remove own collection likes" on public.collection_likes;
create policy "remove own collection likes"
  on public.collection_likes for delete to authenticated
  using (user_id = (select auth.uid()));

-- An explicitly private item stays private even when linked to a public collection.
-- This also protects primary and gallery images because the storage policy calls
-- private.item_is_public().
create or replace function private.item_is_public(target_item uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.items i
    where i.id = target_item and i.is_public
  );
$$;
revoke all on function private.item_is_public(uuid) from public, anon, authenticated;
grant execute on function private.item_is_public(uuid) to anon, authenticated;

-- Canonical, deterministic grouping key. Only explicit aliases are collapsed.
create or replace function private.smart_collection_key(p_field text, p_raw text)
returns text
language sql immutable
set search_path = ''
as $$
  with cleaned as (
    select lower(regexp_replace(normalize(btrim(coalesce(p_raw, '')), NFKC), '[[:space:]]+', ' ', 'g')) as value
  )
  select case
    when p_field not in ('manufacturer','brand','scale','series')
      or value in ('', '-', '—', 'n/a', 'na', 'não informado', 'desconhecido', 'unknown')
    then null
    when p_field = 'brand' and value in ('hot wheels','hotwheels','hotweels','hot weels')
      then 'hot wheels'
    else value
  end
  from cleaned;
$$;
revoke all on function private.smart_collection_key(text,text) from public, anon;
grant execute on function private.smart_collection_key(text,text) to authenticated, service_role;

-- Sync all automatic groups for one owner. Item rows remain canonical; the
-- collection_items rows are memberships, not duplicated item records.
create or replace function private.sync_smart_collections(p_owner_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  group_row record;
begin
  if p_owner_id is null then return; end if;

  for group_row in
    with values_by_field as (
      select i.id, i.owner_id, i.created_at, i.details,
        v.field, v.raw_value,
        private.smart_collection_key(v.field, v.raw_value) as normalized
      from public.items i
      cross join lateral (values
        ('manufacturer'::text, i.details ->> 'manufacturer'),
        ('brand'::text, i.brand),
        ('scale'::text, i.details ->> 'scale'),
        ('series'::text, i.details ->> 'series')
      ) v(field, raw_value)
      where i.owner_id = p_owner_id and i.category = 'Miniaturas' and char_length(btrim(coalesce(v.raw_value,''))) between 1 and 70
    ),
    grouped as (
      select field, normalized, count(*) as item_count,
        (array_agg(
          case when field = 'brand' and normalized = 'hot wheels' then 'Hot Wheels'
               else regexp_replace(normalize(btrim(raw_value), NFKC), '[[:space:]]+', ' ', 'g') end
          order by created_at, id
        ))[1] as display_value,
        (array_agg(coalesce(details ->> 'color','') order by created_at, id))[1] as first_color
      from values_by_field
      where normalized is not null and char_length(normalized) <= 100
      group by field, normalized
      having count(*) >= 2
    )
    select field, normalized, item_count, display_value, first_color
    from grouped
  loop
    insert into public.collections(
      owner_id, name, category, color, description, is_public, emoji,
      is_automatic, smart_key, smart_field, smart_value
    )
    values (
      p_owner_id,
      group_row.display_value,
      'Miniaturas',
      case lower(btrim(group_row.first_color))
        when 'vermelho' then '#E94B4B' when 'red' then '#E94B4B'
        when 'laranja' then '#F07832' when 'orange' then '#F07832'
        when 'amarelo' then '#E9C94A' when 'yellow' then '#E9C94A'
        when 'verde' then '#4D9A68' when 'green' then '#4D9A68'
        when 'azul' then '#4779C7' when 'blue' then '#4779C7'
        when 'roxo' then '#8757B6' when 'purple' then '#8757B6'
        when 'rosa' then '#D77FAE' when 'pink' then '#D77FAE'
        when 'branco' then '#B8BEC8' when 'white' then '#B8BEC8'
        when 'preto' then '#34343B' when 'black' then '#34343B'
        when 'prata' then '#89939F' when 'silver' then '#89939F'
        when 'cinza' then '#737B86' when 'gray' then '#737B86' when 'grey' then '#737B86'
        else case when group_row.first_color ~ '^#[0-9A-Fa-f]{6}$'
          then group_row.first_color else '#6125BF' end
      end,
      'Organizada automaticamente pelo Coollects.',
      true,
      case
        when group_row.field = 'brand' then '🏷️'
        when group_row.field = 'scale' then '📐'
        when group_row.field = 'series' then '🏁'
        when lower(group_row.display_value) like '%ferrari%' then '🏎️'
        when lower(group_row.display_value) like '%porsche%' then '🏁'
        when lower(group_row.display_value) like '%lamborghini%' then '🏎️'
        when lower(group_row.display_value) like '%nissan%' then '🚗'
        when lower(group_row.display_value) like '%toyota%' then '🚙'
        when lower(group_row.display_value) like '%ford%' then '🚘'
        else '🚗'
      end,
      true,
      group_row.field || ':' || group_row.normalized,
      group_row.field,
      group_row.display_value
    )
    on conflict (owner_id, smart_key) where smart_key is not null
    do update set
      name = excluded.name,
      category = excluded.category,
      color = excluded.color,
      description = excluded.description,
      emoji = excluded.emoji,
      smart_field = excluded.smart_field,
      smart_value = excluded.smart_value;
    -- is_public is intentionally not overwritten: a user's privacy choice survives
    -- every future item change and regrouping.
  end loop;

  delete from public.collection_items ci
  using public.collections c
  where ci.collection_id = c.id
    and c.owner_id = p_owner_id
    and c.is_automatic;

  insert into public.collection_items(collection_id, item_id)
  with values_by_field as (
    select i.id, i.owner_id, v.field,
      private.smart_collection_key(v.field, v.raw_value) as normalized
    from public.items i
    cross join lateral (values
      ('manufacturer'::text, i.details ->> 'manufacturer'),
      ('brand'::text, i.brand),
      ('scale'::text, i.details ->> 'scale'),
      ('series'::text, i.details ->> 'series')
    ) v(field, raw_value)
    where i.owner_id = p_owner_id and i.category = 'Miniaturas' and char_length(btrim(coalesce(v.raw_value,''))) between 1 and 70
  ),
  qualifying as (
    select field || ':' || normalized as smart_key
    from values_by_field
    where normalized is not null and char_length(normalized) <= 100
    group by field, normalized
    having count(*) >= 2
  )
  select c.id, v.id
  from public.collections c
  join qualifying q on q.smart_key = c.smart_key
  join values_by_field v on v.field || ':' || v.normalized = c.smart_key
  where c.owner_id = p_owner_id and c.is_automatic
  on conflict (collection_id, item_id) do nothing;
end;
$$;
revoke all on function private.sync_smart_collections(uuid) from public, anon, authenticated;

create or replace function private.on_item_smart_collections_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if (select auth.uid()) is not null and (select auth.uid()) is distinct from old.owner_id then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    perform private.sync_smart_collections(old.owner_id);
    return old;
  elsif tg_op = 'UPDATE' then
    if (select auth.uid()) is not null and ((select auth.uid()) is distinct from old.owner_id or (select auth.uid()) is distinct from new.owner_id) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    if old.owner_id is distinct from new.owner_id then
      perform private.sync_smart_collections(old.owner_id);
    end if;
    perform private.sync_smart_collections(new.owner_id);
    return new;
  else
    if (select auth.uid()) is not null and (select auth.uid()) is distinct from new.owner_id then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    perform private.sync_smart_collections(new.owner_id);
    return new;
  end if;
end;
$$;
revoke all on function private.on_item_smart_collections_change() from public, anon, authenticated;

drop trigger if exists items_sync_smart_collections_insert on public.items;
create trigger items_sync_smart_collections_insert
  after insert on public.items
  for each row execute function private.on_item_smart_collections_change();

drop trigger if exists items_sync_smart_collections_update on public.items;
create trigger items_sync_smart_collections_update
  after update of owner_id, category, brand, details on public.items
  for each row execute function private.on_item_smart_collections_change();

drop trigger if exists items_sync_smart_collections_delete on public.items;
create trigger items_sync_smart_collections_delete
  after delete on public.items
  for each row execute function private.on_item_smart_collections_change();

-- Backfill existing owners through the same path. Existing collection IDs and
-- all current visibility choices are preserved.
do $$
declare owner_row record;
begin
  for owner_row in select distinct owner_id from public.items where category = 'Miniaturas'
  loop
    perform private.sync_smart_collections(owner_row.owner_id);
  end loop;
end;
$$;

-- Collection social counts join the same public/private rules as item likes.
create or replace function public.profile_social_summary(p_profile_id uuid)
returns table(
  followers bigint, following bigint, likes_received bigint, likes_given bigint,
  public_items bigint, public_collections bigint,
  followed_by_me boolean, follows_me boolean
)
language sql stable security invoker set search_path = public, pg_temp
as $$
  select
    (select count(*) from public.user_follows f where f.followed_id = p_profile_id),
    (select count(*) from public.user_follows f where f.follower_id = p_profile_id),
    (
      (select count(*) from public.item_likes l join public.items i on i.id = l.item_id
       where i.owner_id = p_profile_id and private.item_is_public(i.id))
      +
      (select count(*) from public.collection_likes l join public.collections c on c.id = l.collection_id
       where c.owner_id = p_profile_id and c.is_public
         and (not c.is_automatic or (select count(*) from public.collection_items ci join public.items i on i.id = ci.item_id where ci.collection_id = c.id and private.item_is_public(i.id)) >= 2))
    ),
    (
      (select count(*) from public.item_likes l where l.user_id = p_profile_id and private.item_is_public(l.item_id))
      +
      (select count(*) from public.collection_likes l join public.collections c on c.id = l.collection_id
       where l.user_id = p_profile_id and c.is_public
         and (not c.is_automatic or (select count(*) from public.collection_items ci join public.items i on i.id = ci.item_id where ci.collection_id = c.id and private.item_is_public(i.id)) >= 2))
    ),
    (select count(*) from public.items i where i.owner_id = p_profile_id and private.item_is_public(i.id)),
    (select count(*) from public.collections c where c.owner_id = p_profile_id and c.is_public
      and (not c.is_automatic or (select count(*) from public.collection_items ci join public.items i on i.id = ci.item_id where ci.collection_id = c.id and private.item_is_public(i.id)) >= 2)),
    exists(select 1 from public.user_follows f where f.follower_id = (select auth.uid()) and f.followed_id = p_profile_id),
    exists(select 1 from public.user_follows f where f.follower_id = p_profile_id and f.followed_id = (select auth.uid()))
$$;
revoke all on function public.profile_social_summary(uuid) from public, anon, authenticated;
grant execute on function public.profile_social_summary(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
