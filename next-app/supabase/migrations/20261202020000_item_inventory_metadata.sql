-- Private, one-to-one metadata for each physical item already represented by public.items.
-- This is additive: existing item IDs and public catalog semantics do not change.
create table if not exists public.item_inventory (
  item_id uuid primary key references public.items(id) on delete cascade,
  status text not null default 'owned'
    check (status in ('owned','for_trade','for_sale')),
  miniature_condition text not null default 'unknown'
    check (miniature_condition in ('sealed','loose','customized','damaged','restored','unknown')),
  packaging_condition text not null default 'unknown'
    check (packaging_condition in ('mint','near_mint','good','fair','poor','no_packaging','unknown')),
  purchase_price numeric(12,2) check (purchase_price is null or purchase_price >= 0),
  purchase_currency text not null default 'BRL'
    check (purchase_currency ~ '^[A-Z]{3}$'),
  purchased_on date,
  purchase_source text check (purchase_source is null or char_length(purchase_source) <= 120),
  purchase_location text check (purchase_location is null or char_length(purchase_location) <= 160),
  purchase_reference text check (purchase_reference is null or char_length(purchase_reference) <= 120),
  estimated_value numeric(12,2) check (estimated_value is null or estimated_value >= 0),
  valuation_source text check (valuation_source is null or char_length(valuation_source) <= 200),
  valued_on date,
  storage_location text check (storage_location is null or char_length(storage_location) <= 200),
  private_notes text check (private_notes is null or char_length(private_notes) <= 1000),
  -- Preserve the old free-form details.condition value without guessing a new classification.
  legacy_condition text check (legacy_condition is null or char_length(legacy_condition) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.item_inventory is
  'Private per-owner inventory metadata for one physical unit represented by public.items.';
comment on column public.item_inventory.legacy_condition is
  'Original free-form details.condition value preserved during migration; review before mapping.';

-- Preserve the old condition value verbatim. Do not infer miniature/package grades.
insert into public.item_inventory(item_id, legacy_condition)
select i.id, nullif(left(i.details->>'condition',120),'')
from public.items i
on conflict (item_id) do nothing;

alter table public.item_inventory enable row level security;
revoke all on public.item_inventory from public, anon;
grant select, insert, update, delete on public.item_inventory to authenticated;\ngrant select, insert, update, delete on public.item_inventory to service_role;

drop policy if exists "item inventory owner read" on public.item_inventory;
create policy "item inventory owner read"
  on public.item_inventory for select to authenticated
  using ((select private.current_user_owns_item(item_id)));

drop policy if exists "item inventory owner insert" on public.item_inventory;
create policy "item inventory owner insert"
  on public.item_inventory for insert to authenticated
  with check ((select private.current_user_owns_item(item_id)));

drop policy if exists "item inventory owner update" on public.item_inventory;
create policy "item inventory owner update"
  on public.item_inventory for update to authenticated
  using ((select private.current_user_owns_item(item_id)))
  with check ((select private.current_user_owns_item(item_id)));

drop policy if exists "item inventory owner delete" on public.item_inventory;
create policy "item inventory owner delete"
  on public.item_inventory for delete to authenticated
  using ((select private.current_user_owns_item(item_id)));

create index if not exists item_inventory_status_idx
  on public.item_inventory(status, purchased_on desc);

-- New items automatically receive an empty private inventory record.
create or replace function public.ensure_item_inventory()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.item_inventory(item_id, legacy_condition)
  values (new.id, nullif(left(new.details->>'condition',120),''))
  on conflict (item_id) do nothing;
  return new;
end;
$$;
revoke all on function public.ensure_item_inventory() from public, anon, authenticated;

drop trigger if exists ensure_item_inventory_after_insert on public.items;
create trigger ensure_item_inventory_after_insert
  after insert on public.items
  for each row execute function public.ensure_item_inventory();

create or replace function public.touch_item_inventory_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.touch_item_inventory_updated_at() from public, anon, authenticated;

drop trigger if exists touch_item_inventory_updated_at on public.item_inventory;
create trigger touch_item_inventory_updated_at
  before update on public.item_inventory
  for each row execute function public.touch_item_inventory_updated_at();
