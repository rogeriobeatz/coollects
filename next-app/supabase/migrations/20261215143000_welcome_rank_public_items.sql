-- Rank only miniatures visible under the calling role's item and like policies.
create or replace function public.welcome_most_liked_miniatures()
returns table(id uuid,name text,owner_id uuid,photo_path text)
language sql stable security invoker set search_path = ''
as $$
 select i.id,i.name,i.owner_id,i.photo_path
 from public.items i
 left join public.item_likes l on l.item_id=i.id
 where i.category='Miniaturas' and i.is_public and i.photo_path is not null
 and i.photo_path like i.owner_id::text || '/%'
 group by i.id,i.name,i.owner_id,i.photo_path,i.created_at
 order by count(l.item_id) desc,i.created_at desc,i.id
 limit 16
$$;
revoke all on function public.welcome_most_liked_miniatures() from public, authenticated;
grant execute on function public.welcome_most_liked_miniatures() to anon;
