-- Run as database administrator. All users and records are rolled back.
begin;
do $$
declare
  owner_user uuid := gen_random_uuid();
  other_user uuid := gen_random_uuid();
  job_id uuid;
  item_id uuid;
  allowed boolean;
  denied boolean;
  public_is_definer boolean;
  private_is_definer boolean;
  v_config text;
  i integer;
begin
  if has_function_privilege('anon','public.consume_scan_quota()','EXECUTE')
     or has_function_privilege('anon','public.retry_bulk_import_item(uuid)','EXECUTE') then
    raise exception 'Anonymous role can execute a privileged RPC wrapper';
  end if;

  select prosecdef into public_is_definer
  from pg_proc where oid='public.consume_scan_quota()'::regprocedure;
  if public_is_definer then raise exception 'consume_scan_quota public wrapper must be SECURITY INVOKER'; end if;

  select prosecdef, array_to_string(proconfig,',')
  into private_is_definer, v_config
  from pg_proc where oid='private.consume_scan_quota()'::regprocedure;
  if not private_is_definer or v_config not like '%search_path=""%' then
    raise exception 'Private quota implementation must be SECURITY DEFINER with empty search_path';
  end if;

  select prosecdef into public_is_definer
  from pg_proc where oid='public.retry_bulk_import_item(uuid)'::regprocedure;
  if public_is_definer then raise exception 'retry_bulk_import_item public wrapper must be SECURITY INVOKER'; end if;

  select prosecdef, array_to_string(proconfig,',')
  into private_is_definer, v_config
  from pg_proc where oid='private.retry_bulk_import_item(uuid)'::regprocedure;
  if not private_is_definer or v_config not like '%search_path=""%' then
    raise exception 'Private retry implementation must be SECURITY DEFINER with empty search_path';
  end if;

  insert into auth.users(id,aud,role,email) values
    (owner_user,'authenticated','authenticated','rpc-owner-'||owner_user||'@example.invalid'),
    (other_user,'authenticated','authenticated','rpc-other-'||other_user||'@example.invalid');

  insert into public.bulk_import_jobs(owner_id,status,total_count)
  values(owner_user,'failed',1) returning id into job_id;

  insert into public.bulk_import_items(job_id,owner_id,photo_path,status)
  values(job_id,owner_user,owner_user::text||'/qa.jpg','failed') returning id into item_id;

  perform set_config('request.jwt.claim.sub', other_user::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub',other_user,'role','authenticated')::text, true);
  execute 'set local role authenticated';

  denied := false;
  begin
    perform public.retry_bulk_import_item(item_id);
  exception when insufficient_privilege then
    denied := true;
  end;
  if not denied then raise exception 'A different user retried another owner''s bulk import item'; end if;

  perform set_config('request.jwt.claim.sub', owner_user::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub',owner_user,'role','authenticated')::text, true);

  for i in 1..10 loop
    select public.consume_scan_quota() into allowed;
    if not allowed then raise exception 'Quota rejected an allowed scan number %',i; end if;
  end loop;
  select public.consume_scan_quota() into allowed;
  if allowed then raise exception 'Quota allowed an eleventh scan'; end if;

  perform public.retry_bulk_import_item(item_id);
  if not exists(
    select 1 from public.bulk_import_items
    where id=item_id and owner_id=owner_user and status='queued'
  ) then raise exception 'Owner could not retry own failed item'; end if;
  if not exists(
    select 1 from public.bulk_import_jobs
    where id=job_id and owner_id=owner_user and status='queued'
  ) then raise exception 'Retry did not return the parent job to queued'; end if;
end;
$$;
rollback;
