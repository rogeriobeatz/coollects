-- Keep the Data API wrappers invoker-only. The privileged implementations live
-- in the non-exposed private schema and enforce auth.uid() explicitly.
grant usage on schema private to authenticated;

create or replace function private.consume_scan_quota()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  accepted boolean;
begin
  if (select auth.uid()) is null then
    return false;
  end if;

  insert into public.scan_quotas as quota (user_id, scan_day, used)
  values (
    (select auth.uid()),
    (pg_catalog.now() at time zone 'utc')::date,
    1
  )
  on conflict (user_id, scan_day) do update
    set used = quota.used + 1
    where quota.used < 10
  returning true into accepted;

  return coalesce(accepted, false);
end;
$$;

revoke all on function private.consume_scan_quota() from public, anon, authenticated;
grant execute on function private.consume_scan_quota() to authenticated;

create or replace function public.consume_scan_quota()
returns boolean
language sql
security invoker
set search_path = ''
as $$
  select private.consume_scan_quota();
$$;

revoke all on function public.consume_scan_quota() from public, anon, authenticated;
grant execute on function public.consume_scan_quota() to authenticated;

create or replace function private.retry_bulk_import_item(p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job uuid;
  v_owner uuid := (select auth.uid());
begin
  if v_owner is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  update public.bulk_import_items
  set status = 'queued',
      error_message = null,
      updated_at = pg_catalog.now()
  where id = p_item_id
    and owner_id = v_owner
    and status = 'failed'
  returning job_id into v_job;

  if v_job is null then
    raise exception 'item is not retryable or does not belong to user' using errcode = '42501';
  end if;

  update public.bulk_import_jobs
  set status = 'queued',
      updated_at = pg_catalog.now()
  where id = v_job
    and owner_id = v_owner;
end;
$$;

revoke all on function private.retry_bulk_import_item(uuid) from public, anon, authenticated;
grant execute on function private.retry_bulk_import_item(uuid) to authenticated;

create or replace function public.retry_bulk_import_item(p_item_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.retry_bulk_import_item(p_item_id);
$$;

revoke all on function public.retry_bulk_import_item(uuid) from public, anon, authenticated;
grant execute on function public.retry_bulk_import_item(uuid) to authenticated;
