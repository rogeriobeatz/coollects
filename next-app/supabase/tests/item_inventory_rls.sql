-- Run as database administrator. All test users and records are rolled back.
begin;
do $$
declare
  owner_user uuid := gen_random_uuid();
  other_user uuid := gen_random_uuid();
  owned_item uuid;
  affected integer;
  denied boolean;
begin
  insert into auth.users(id,aud,role,email) values
    (owner_user,'authenticated','authenticated','inventory-owner-'||owner_user||'@example.invalid'),
    (other_user,'authenticated','authenticated','inventory-other-'||other_user||'@example.invalid');

  perform set_config('request.jwt.claim.sub', owner_user::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub',owner_user,'role','authenticated')::text, true);
  execute 'set local role authenticated';

  insert into public.items(owner_id,name,category,details)
  values(owner_user,'Miniatura inventário QA','Miniaturas','{"condition":"Bom estado"}'::jsonb)
  returning id into owned_item;

  if not exists (
    select 1 from public.item_inventory
    where item_id=owned_item and legacy_condition='Bom estado'
  ) then
    raise exception 'New items must receive a private inventory row and preserve legacy condition';
  end if;

  update public.item_inventory
  set status='for_trade',
      miniature_condition='loose',
      packaging_condition='no_packaging',
      purchase_price=25.50,
      purchase_currency='BRL',
      purchased_on=date '2026-11-20',
      storage_location='Estante A / Caixa 02'
  where item_id=owned_item;

  if not exists (
    select 1 from public.item_inventory
    where item_id=owned_item
      and status='for_trade'
      and miniature_condition='loose'
      and packaging_condition='no_packaging'
      and purchase_price=25.50
      and storage_location='Estante A / Caixa 02'
  ) then
    raise exception 'Owner must be able to maintain inventory metadata';
  end if;

  perform set_config('request.jwt.claim.sub', other_user::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub',other_user,'role','authenticated')::text, true);

  if exists(select 1 from public.item_inventory where item_id=owned_item) then
    raise exception 'Another account can read private inventory metadata';
  end if;

  update public.item_inventory set status='for_sale' where item_id=owned_item;
  get diagnostics affected = row_count;
  if affected <> 0 then
    raise exception 'Another account can update private inventory metadata';
  end if;

  denied := false;
  begin
    insert into public.item_inventory(item_id) values(owned_item);
  exception when insufficient_privilege then
    denied := true;
  end;
  if not denied then
    raise exception 'Another account can insert inventory metadata for a foreign item';
  end if;

  execute 'set local role anon';
  denied := false;
  begin
    perform count(*) from public.item_inventory;
  exception when insufficient_privilege then
    denied := true;
  end;
  if not denied then
    raise exception 'Anonymous users can read private inventory metadata';
  end if;

  perform set_config('request.jwt.claim.sub', owner_user::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub',owner_user,'role','authenticated')::text, true);
  execute 'set local role authenticated';
  delete from public.items where id=owned_item;
  if exists(select 1 from public.item_inventory where item_id=owned_item) then
    raise exception 'Deleting an item must cascade its private inventory row';
  end if;
end;
$$;
rollback;
