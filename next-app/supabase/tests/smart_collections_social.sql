-- Automatic collection records and collection likes follow owner and item privacy.
begin;
do $$
declare
  owner_user uuid := gen_random_uuid();
  fan_user uuid := gen_random_uuid();
  auto_id uuid;
  car_one uuid;
  car_two uuid;
  private_car uuid;
  like_count bigint;
begin
  insert into auth.users(id,aud,role,email) values
    (owner_user,'authenticated','authenticated','smart-owner-'||owner_user||'@example.invalid'),
    (fan_user,'authenticated','authenticated','smart-fan-'||fan_user||'@example.invalid');

  perform set_config('request.jwt.claim.sub',owner_user::text,true);
  perform set_config('request.jwt.claims',json_build_object('sub',owner_user,'role','authenticated')::text,true);
  execute 'set local role authenticated';

  insert into public.items(owner_id,name,category,brand,details)
    values(owner_user,'Porsche 911','Miniaturas','Hot Wheels','{"manufacturer":"Porsche","scale":"1:64","series":"Boulevard","color":"Vermelho"}')
    returning id into car_one;
  insert into public.items(owner_id,name,category,brand,details)
    values(owner_user,'Porsche 911 GT3','Miniaturas','Hot wheels','{"manufacturer":"Porsche","scale":"1:64","series":"Boulevard","color":"Preto"}')
    returning id into car_two;

  select id into auto_id from public.collections
    where owner_id=owner_user and is_automatic and smart_key='manufacturer:porsche';
  if auto_id is null then raise exception 'Automatic manufacturer collection was not created'; end if;
  if (select count(*) from public.collection_items where collection_id=auto_id) <> 2
    then raise exception 'Automatic collection memberships were not synced'; end if;
  if not (select is_public from public.collections where id=auto_id)
    then raise exception 'Automatic collections are not public by default'; end if;
  if exists(select 1 from public.collections where owner_id=owner_user and is_automatic and smart_key='series:boulevard')
    then raise exception 'Series must not generate automatic collections'; end if;

  insert into public.items(owner_id,name,category,brand,details,is_public)
    values(owner_user,'Private Porsche','Miniaturas','Hot Wheels','{"manufacturer":"Porsche","scale":"1:64"}',false)
    returning id into private_car;
  if private.item_is_public(private_car) then raise exception 'Private item became public through collection membership'; end if;

  perform set_config('request.jwt.claim.sub',fan_user::text,true);
  perform set_config('request.jwt.claims',json_build_object('sub',fan_user,'role','authenticated')::text,true);
  if (select count(*) from public.collection_items where collection_id=auto_id) <> 2
    then raise exception 'Private item membership leaked through collection_items RLS'; end if;
  if (select count(*) from public.items where id=private_car) <> 0
    then raise exception 'Private item leaked through items RLS'; end if;

  insert into public.collection_likes(user_id,collection_id) values(fan_user,auto_id);
  select count(*) into like_count from public.collection_likes where collection_id=auto_id;
  if like_count <> 1 then raise exception 'Collection like was not stored'; end if;

  perform set_config('request.jwt.claim.sub',owner_user::text,true);
  perform set_config('request.jwt.claims',json_build_object('sub',owner_user,'role','authenticated')::text,true);
  update public.collections set is_public=false where id=auto_id;
  update public.items set details=details || '{"color":"Azul"}'::jsonb where id=car_one;
  if (select is_public from public.collections where id=auto_id)
    then raise exception 'Automatic collection sync overwrote the privacy choice'; end if;
  perform set_config('request.jwt.claim.sub',fan_user::text,true);
  perform set_config('request.jwt.claims',json_build_object('sub',fan_user,'role','authenticated')::text,true);
  begin
    insert into public.collection_likes(user_id,collection_id) values(fan_user,auto_id);
    raise exception 'A private collection accepted a like';
  exception when insufficient_privilege then null;
  end;
end;
$$;
rollback;
