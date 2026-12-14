-- Run after 20261214010000_remove_bulk_import.sql.
do $$
begin
  if to_regclass('public.bulk_import_jobs') is not null then
    raise exception 'bulk_import_jobs still exists';
  end if;
  if to_regclass('public.bulk_import_items') is not null then
    raise exception 'bulk_import_items still exists';
  end if;
  if to_regprocedure('public.create_bulk_import_job(text[])') is not null
     or to_regprocedure('public.claim_bulk_import_items(integer)') is not null
     or to_regprocedure('public.finish_bulk_import_item(uuid,jsonb,text)') is not null
     or to_regprocedure('public.save_bulk_import_item(uuid,text,text,text,text,uuid[],jsonb)') is not null
     or to_regprocedure('public.retry_bulk_import_item(uuid)') is not null
     or to_regprocedure('private.retry_bulk_import_item(uuid)') is not null then
    raise exception 'bulk import RPC still exists';
  end if;
  if exists (select 1 from cron.job where jobname = 'coollects-bulk-import-worker') then
    raise exception 'bulk import cron job still exists';
  end if;
end;
$$;
