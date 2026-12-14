-- Coollects community ranking engine.
-- Rankings are snapshots refreshed every 15 minutes; awards are archived only
-- after a weekly/monthly period closes. All timestamps use Sao Paulo calendar time.

create table if not exists public.community_ranking_entries (
  category text not null,
  period_type text not null check (period_type in ('week','month','all')),
  period_start date not null,
  subject_type text not null check (subject_type in ('user','collection','model')),
  subject_id uuid not null,
  score numeric(14,2) not null default 0,
  position integer not null check (position > 0),
  metadata jsonb not null default '{}'::jsonb,
  calculated_at timestamptz not null default now(),
  primary key (category, period_type, period_start, subject_type, subject_id)
);

create index if not exists community_ranking_entries_lookup
  on public.community_ranking_entries(category, period_type, period_start, position);

alter table public.community_ranking_entries enable row level security;
revoke all on public.community_ranking_entries from public, anon, authenticated;
grant select on public.community_ranking_entries to anon, authenticated;
drop policy if exists "public rankings are readable" on public.community_ranking_entries;
create policy "public rankings are readable"
  on public.community_ranking_entries for select to anon, authenticated using (true);

create table if not exists public.community_ranking_awards (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  period_type text not null check (period_type in ('week','month','all')),
  period_start date not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  position integer not null check (position > 0),
  score numeric(14,2) not null default 0,
  granted_at timestamptz not null default now(),
  expires_at timestamptz,
  criteria_version integer not null default 1,
  unique(category, period_type, period_start, position)
);

create index if not exists community_ranking_awards_user
  on public.community_ranking_awards(user_id, granted_at desc);

alter table public.community_ranking_awards enable row level security;
revoke all on public.community_ranking_awards from public, anon, authenticated;
grant select on public.community_ranking_awards to anon, authenticated;
drop policy if exists "ranking awards are readable" on public.community_ranking_awards;
create policy "ranking awards are readable"
  on public.community_ranking_awards for select to anon, authenticated using (true);

-- Compact counters make all-time rankings O(users), not full scans of item/social tables.
create table if not exists private.community_user_metrics (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  public_miniatures_count bigint not null default 0 check (public_miniatures_count >= 0),
  follower_count bigint not null default 0 check (follower_count >= 0),
  updated_at timestamptz not null default now()
);
revoke all on private.community_user_metrics from public, anon, authenticated;

create index if not exists items_public_miniatures_created_owner
  on public.items(created_at, owner_id) where is_public and category='Miniaturas';

insert into private.community_user_metrics(user_id,public_miniatures_count,follower_count)
select p.id,
  coalesce(i.item_count,0),
  coalesce(f.follower_count,0)
from public.profiles p
left join (
  select owner_id,count(*)::bigint item_count
  from public.items where is_public and category='Miniaturas' group by owner_id
) i on i.owner_id=p.id
left join (
  select followed_id,count(*)::bigint follower_count
  from public.user_follows group by followed_id
) f on f.followed_id=p.id
where coalesce(i.item_count,0)>0 or coalesce(f.follower_count,0)>0
on conflict(user_id) do update set
  public_miniatures_count=excluded.public_miniatures_count,
  follower_count=excluded.follower_count,
  updated_at=now();

create or replace function private.track_public_miniature_metrics()
returns trigger language plpgsql security definer set search_path=''
as $
begin
  if tg_op in ('UPDATE','DELETE') and old.is_public and old.category='Miniaturas' then
    update private.community_user_metrics
      set public_miniatures_count=greatest(public_miniatures_count-1,0),updated_at=pg_catalog.now()
      where user_id=old.owner_id;
  end if;
  if tg_op in ('INSERT','UPDATE') and new.is_public and new.category='Miniaturas' then
    insert into private.community_user_metrics(user_id,public_miniatures_count)
      values(new.owner_id,1)
    on conflict(user_id) do update set
      public_miniatures_count=private.community_user_metrics.public_miniatures_count+1,
      updated_at=pg_catalog.now();
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$;
revoke all on function private.track_public_miniature_metrics() from public,anon,authenticated;
drop trigger if exists items_track_public_miniature_metrics on public.items;
create trigger items_track_public_miniature_metrics
  after insert or update of owner_id,is_public,category or delete on public.items
  for each row execute function private.track_public_miniature_metrics();

create or replace function private.track_follower_metrics()
returns trigger language plpgsql security definer set search_path=''
as $
begin
  if tg_op='DELETE' then
    update private.community_user_metrics
      set follower_count=greatest(follower_count-1,0),updated_at=pg_catalog.now()
      where user_id=old.followed_id;
    return old;
  end if;
  insert into private.community_user_metrics(user_id,follower_count)
    values(new.followed_id,1)
  on conflict(user_id) do update set
    follower_count=private.community_user_metrics.follower_count+1,
    updated_at=pg_catalog.now();
  return new;
end;
$;
revoke all on function private.track_follower_metrics() from public,anon,authenticated;
drop trigger if exists user_follows_track_ranking_metrics on public.user_follows;
create trigger user_follows_track_ranking_metrics
  after insert or delete on public.user_follows
  for each row execute function private.track_follower_metrics();

create or replace function private.refresh_community_rankings(p_refresh_models boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  local_now timestamp := pg_catalog.now() at time zone 'America/Sao_Paulo';
  week_start date := pg_catalog.date_trunc('week', pg_catalog.now() at time zone 'America/Sao_Paulo')::date;
  month_start date := pg_catalog.date_trunc('month', pg_catalog.now() at time zone 'America/Sao_Paulo')::date;
  all_start date := date '2000-01-01';
  previous_week date := (pg_catalog.date_trunc('week', pg_catalog.now() at time zone 'America/Sao_Paulo') - interval '7 days')::date;
  previous_month date := (pg_catalog.date_trunc('month', pg_catalog.now() at time zone 'America/Sao_Paulo') - interval '1 month')::date;
  week_boundary timestamptz := week_start::timestamp at time zone 'America/Sao_Paulo';
  next_week_boundary timestamptz := (week_start + 7)::timestamp at time zone 'America/Sao_Paulo';
  month_boundary timestamptz := month_start::timestamp at time zone 'America/Sao_Paulo';
  next_month_boundary timestamptz := (month_start + interval '1 month')::timestamp at time zone 'America/Sao_Paulo';
begin
  -- Archive winners from closed seasons. The unique key makes retries harmless.
  insert into public.community_ranking_awards(category,period_type,period_start,user_id,position,score,granted_at)
  select e.category,e.period_type,e.period_start,e.subject_id,e.position,e.score,pg_catalog.now()
  from public.community_ranking_entries e
  where e.subject_type='user' and e.position=1 and (
    (e.period_type='week' and e.period_start=previous_week)
    or (e.period_type='month' and e.period_start=previous_month)
  )
  on conflict(category,period_type,period_start,position) do nothing;

  -- Refresh only the active week/month plus the compact all-time leaderboards.
  delete from public.community_ranking_entries
  where (period_type='week' and period_start=week_start)
     or (period_type='month' and period_start=month_start)
     or (period_type='all' and (category<>'most_collected_models' or p_refresh_models));

  -- Top collectors: valid public miniatures added in each period.
  insert into public.community_ranking_entries(category,period_type,period_start,subject_type,subject_id,score,position,metadata,calculated_at)
  with periods as (
    select 'week'::text period_type, week_start period_start, week_boundary starts_at, next_week_boundary ends_at
    union all
    select 'month', month_start, month_boundary, next_month_boundary
  ), counts as (
    select p.period_type,p.period_start,i.owner_id,count(*)::numeric score
    from periods p join public.items i on i.created_at>=p.starts_at and i.created_at<p.ends_at
    where i.is_public and i.category='Miniaturas'
    group by p.period_type,p.period_start,i.owner_id
  ), ranked as (
    select c.*,row_number() over(partition by c.period_type order by c.score desc,c.owner_id) position
    from counts c
  )
  select 'top_collectors',period_type,period_start,'user',owner_id,score,position,
    jsonb_build_object('metric','public_miniatures_added'),pg_catalog.now()
  from ranked where position<=100;

  -- All-time largest public collections of miniatures.
  insert into public.community_ranking_entries(category,period_type,period_start,subject_type,subject_id,score,position,metadata,calculated_at)
  with counts as (
    select m.user_id owner_id,m.public_miniatures_count::numeric score
    from private.community_user_metrics m where m.public_miniatures_count>0
  ), ranked as (
    select c.*,row_number() over(order by c.score desc,c.owner_id) position from counts c
  )
  select 'top_collectors','all',all_start,'user',owner_id,score,position,
    jsonb_build_object('metric','public_miniatures_total'),pg_catalog.now()
  from ranked where position<=100;

  -- Most popular collectors: current follower count, not a temporary sum of events.
  insert into public.community_ranking_entries(category,period_type,period_start,subject_type,subject_id,score,position,metadata,calculated_at)
  with counts as (
    select m.user_id followed_id,m.follower_count::numeric score
    from private.community_user_metrics m where m.follower_count>0
  ), ranked as (
    select c.*,row_number() over(order by c.score desc,c.followed_id) position from counts c
  )
  select 'most_popular','all',all_start,'user',followed_id,score,position,
    jsonb_build_object('metric','followers'),pg_catalog.now()
  from ranked where position<=100;

  -- Most admired public collections. Hidden/private collections never enter.
  insert into public.community_ranking_entries(category,period_type,period_start,subject_type,subject_id,score,position,metadata,calculated_at)
  with counts as (
    select c.id,c.owner_id,count(l.user_id)::numeric score
    from public.collections c
    left join public.collection_likes l on l.collection_id=c.id
    where c.is_public
    group by c.id,c.owner_id
  ), ranked as (
    select c.*,row_number() over(order by c.score desc,c.id) position from counts c
  )
  select 'top_collections','all',all_start,'collection',id,score,position,
    jsonb_build_object('owner_id',owner_id,'metric','likes'),pg_catalog.now()
  from ranked where position<=100;

  if p_refresh_models then
  -- Models most frequently present in distinct public garages.
  -- Normalization is intentionally conservative: trim/collapse whitespace and lowercase.
  insert into public.community_ranking_entries(category,period_type,period_start,subject_type,subject_id,score,position,metadata,calculated_at)
  with models as (
    select lower(regexp_replace(btrim(i.brand),'[[:space:]]+',' ','g')) brand_key,
      lower(regexp_replace(btrim(i.name),'[[:space:]]+',' ','g')) name_key,
      min(i.brand) brand,min(i.name) name,count(distinct i.owner_id)::numeric score
    from public.items i
    where i.is_public and i.category='Miniaturas'
      and nullif(btrim(i.brand),'') is not null and nullif(btrim(i.name),'') is not null
    group by 1,2
  ), ranked as (
    select m.*,row_number() over(order by m.score desc,m.brand_key,m.name_key) position
    from models m
  )
  select 'most_collected_models','all',all_start,'model',
    (pg_catalog.substr(pg_catalog.md5(brand_key||':'||name_key),1,8)||'-'||pg_catalog.substr(pg_catalog.md5(brand_key||':'||name_key),9,4)||'-'||pg_catalog.substr(pg_catalog.md5(brand_key||':'||name_key),13,4)||'-'||pg_catalog.substr(pg_catalog.md5(brand_key||':'||name_key),17,4)||'-'||pg_catalog.substr(pg_catalog.md5(brand_key||':'||name_key),21,12))::uuid,
    score,position,jsonb_build_object('brand',brand,'name',name,'distinct_collectors',score),pg_catalog.now()
  from ranked where position<=100;
  end if;
end;
$;

revoke all on function private.refresh_community_rankings(boolean) from public, anon, authenticated;

create or replace function public.get_community_rankings(
  p_category text default 'top_collectors',
  p_period_type text default 'week',
  p_limit integer default 50
)
returns table(
  category text,period_type text,period_start date,subject_type text,subject_id uuid,
  score numeric,position integer,metadata jsonb,calculated_at timestamptz,
  username text,display_name text,avatar_path text,collection_name text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select e.category,e.period_type,e.period_start,e.subject_type,e.subject_id,e.score,e.position,e.metadata,e.calculated_at,
    p.username,p.display_name,p.avatar_path,c.name
  from public.community_ranking_entries e
  left join public.profiles p on e.subject_type='user' and p.id=e.subject_id
  left join public.collections c on e.subject_type='collection' and c.id=e.subject_id and c.is_public
  where e.category=p_category and e.period_type=p_period_type
  order by e.position
  limit least(greatest(coalesce(p_limit,50),1),100);
$$;

revoke all on function public.get_community_rankings(text,text,integer) from public,anon,authenticated;
grant execute on function public.get_community_rankings(text,text,integer) to anon,authenticated;

-- pg_cron is already enabled in this project. Use cron.schedule/unschedule APIs,
-- never write directly to cron.job.
do $$
declare existing_job bigint;
begin
  select jobid into existing_job from cron.job where jobname='coollects-refresh-rankings';
  if existing_job is not null then perform cron.unschedule(existing_job); end if;
  perform cron.schedule(
    'coollects-refresh-rankings',
    '0 * * * *',
    'select private.refresh_community_rankings(false);'
  );
  select jobid into existing_job from cron.job where jobname='coollects-refresh-model-rankings';
  if existing_job is not null then perform cron.unschedule(existing_job); end if;
  perform cron.schedule(
    'coollects-refresh-model-rankings',
    '0 4 * * *',
    'select private.refresh_community_rankings(true);'
  );
end;
$$;

select private.refresh_community_rankings(true);
notify pgrst,'reload schema';
