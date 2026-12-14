-- Remove the retired bulk-import pipeline while preserving individual recognition.
-- The recognition worker reuses the Vault credentials, pg_cron and pg_net, so those remain.

select cron.unschedule(jobid)
from cron.job
where jobname = 'coollects-bulk-import-worker';

-- Remove uploaded photos that were never saved as inventory items.
-- Saved rows are retained as item photos in the shared storage bucket.
delete from storage.objects as objects
using public.bulk_import_items as items
where objects.bucket_id = 'coollects-items'
  and objects.name = items.photo_path
  and items.status <> 'saved';

drop function if exists public.create_bulk_import_job(text[]);
drop function if exists public.claim_bulk_import_items(integer);
drop function if exists public.finish_bulk_import_item(uuid, jsonb, text);
drop function if exists public.save_bulk_import_item(uuid, text, text, text, text, uuid[], jsonb);
drop function if exists public.retry_bulk_import_item(uuid);
drop function if exists private.retry_bulk_import_item(uuid);

drop table if exists public.bulk_import_items cascade;
drop table if exists public.bulk_import_jobs cascade;
