-- Cover foreign-key columns used by owner filters and referential actions.
-- The current dataset is small; these indexes protect expected growth and cascades.
create index if not exists bulk_import_items_owner_id_idx
  on public.bulk_import_items(owner_id);

create index if not exists bulk_import_jobs_owner_id_idx
  on public.bulk_import_jobs(owner_id);

create index if not exists collections_cover_item_id_idx
  on public.collections(cover_item_id);

create index if not exists push_delivery_claims_actor_id_idx
  on public.push_delivery_claims(actor_id);

create index if not exists push_delivery_claims_recipient_id_idx
  on public.push_delivery_claims(recipient_id);
