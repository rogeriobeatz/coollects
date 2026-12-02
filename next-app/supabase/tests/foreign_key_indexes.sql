-- Read-only assertion for the five FK indexes identified by Supabase Advisors.
do $$
declare
  expected text[] := array[
    'bulk_import_items_owner_id_idx',
    'bulk_import_jobs_owner_id_idx',
    'collections_cover_item_id_idx',
    'push_delivery_claims_actor_id_idx',
    'push_delivery_claims_recipient_id_idx'
  ];
  missing text[];
begin
  select array_agg(index_name)
  into missing
  from unnest(expected) as expected_index(index_name)
  where not exists (
    select 1
    from pg_index i
    join pg_class c on c.oid=i.indexrelid
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname=index_name and i.indisvalid and i.indisready
  );

  if missing is not null then
    raise exception 'Missing or invalid FK indexes: %', array_to_string(missing, ', ');
  end if;
end;
$$;
