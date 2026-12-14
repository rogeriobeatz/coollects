-- Only explicit nominations can appear on the signed-out welcome page.
alter table public.items add column if not exists welcome_featured boolean not null default false;
create index if not exists welcome_nominations on public.items(created_at desc)
 where welcome_featured and is_public and photo_path is not null;

create table if not exists private.collector_journey(
 owner_id uuid primary key references auth.users(id) on delete cascade,
 last_visit date not null,
 streak integer not null default 1,
 best integer not null default 1,
 badges text[] not null default '{}',
 finish text not null default 'classic'
);
alter table private.collector_journey enable row level security;
revoke all on private.collector_journey from anon,authenticated,public;

-- Serialize visits, including simultaneous requests from different devices.
create or replace function private.visit_collector(p_finish text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid();
 today date:=(now() at time zone 'America/Sao_Paulo')::date;
 j private.collector_journey;
 n int; stories int; manual int; d int;
 earned text[]:='{}';
begin
 if uid is null then raise exception 'Sign in required'; end if;
 insert into private.collector_journey(owner_id,last_visit) values(uid,today)
 on conflict do nothing;
 select * into strict j from private.collector_journey where owner_id=uid for update;
 if today>j.last_visit then
  j.streak:=case when today=j.last_visit+1 then j.streak+1 else 1 end;
  j.best:=greatest(j.best,j.streak);
  j.last_visit:=today;
 end if;
 select count(*),count(*) filter(where length(trim(notes))>0) into n,stories from public.items where owner_id=uid;
 select count(*) into manual from public.collections where owner_id=uid and not coalesce(is_automatic,false);
 foreach d in array array[1,10,50,100,500] loop
  if n>=d then earned:=array_append(earned,'items-'||d); end if;
 end loop;
 if manual>0 then earned:=array_append(earned,'collection'); end if;
 if stories>0 then earned:=array_append(earned,'story'); end if;
 if exists(select 1 from public.user_follows f where f.followed_id=uid and f.follower_id<>uid) then earned:=array_append(earned,'follower'); end if;
 if exists(select 1 from public.item_likes l join public.items i on i.id=l.item_id where i.owner_id=uid and l.user_id<>uid) then earned:=array_append(earned,'like'); end if;
 foreach d in array array[5,10,20,50,100] loop
  if j.best>=d then earned:=array_append(earned,'days-'||d); end if;
 end loop;
 earned:=array(select unnest(earned) except select unnest(j.badges));
 j.badges:=j.badges||earned;
 if p_finish is not null then
  if not (p_finish='classic' or (p_finish='bronze' and j.best>=5)
    or (p_finish='chrome' and j.best>=10) or (p_finish='metal' and j.best>=20)
    or (p_finish='prism' and j.best>=50) or (p_finish='gold' and j.best>=100))
    then raise exception 'Locked finish'; end if;
  j.finish:=p_finish;
 end if;
 update private.collector_journey set last_visit=j.last_visit,streak=j.streak,best=j.best,
 badges=j.badges,finish=j.finish where owner_id=uid;
 return to_jsonb(j)||jsonb_build_object('earned',earned);
end $$;
create or replace function public.visit_collector(p_finish text default null)
returns jsonb language sql security invoker set search_path='' as $$
 select private.visit_collector(p_finish)
$$;
revoke all on function private.visit_collector(text),public.visit_collector(text) from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.visit_collector(text),public.visit_collector(text) to authenticated;
