-- A reminder belongs to one user and one confirmed event, with one selected visit date.
create table public.event_reminders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 event_id uuid not null references public.events(id) on delete cascade,
 visit_date date not null,
 remind_at timestamptz not null,
 status text not null default 'pending' check(status in ('pending','processing','sent','failed','cancelled')),
 attempts integer not null default 0 check(attempts between 0 and 3),
 next_attempt_at timestamptz not null default now(),
 claim_id uuid,
 lease_until timestamptz,
 last_error text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(user_id,event_id)
);
create index event_reminders_event_idx on public.event_reminders(event_id);
create index event_reminders_due_idx on public.event_reminders(next_attempt_at,remind_at) where status='pending';
create index event_reminders_lease_idx on public.event_reminders(lease_until) where status='processing';
alter table public.event_reminders enable row level security;
revoke all on public.event_reminders from public, anon, authenticated;
grant select on public.event_reminders to authenticated;
grant select,insert,update,delete on public.event_reminders to service_role;
create policy event_reminders_own_select on public.event_reminders for select to authenticated
 using ((select auth.uid())=user_id);

-- Only a hash is exposed to the backend service role. The random raw token lives in Vault.
create table public.event_reminder_scheduler (
 singleton boolean primary key default true check(singleton),
 token_hash text not null check(token_hash ~ '^[0-9a-f]{64}$')
);
alter table public.event_reminder_scheduler enable row level security;
revoke all on public.event_reminder_scheduler from public, anon, authenticated;
grant select on public.event_reminder_scheduler to service_role;
do $$
declare secret_token text:=encode(extensions.gen_random_bytes(32),'hex');
begin
 perform vault.create_secret(secret_token,'coollects_event_reminder_dispatch_token','Dedicated token for event reminder dispatch');
 insert into public.event_reminder_scheduler(singleton,token_hash)
 values(true,encode(extensions.digest(secret_token,'sha256'),'hex'));
end $$;

-- Claim with a lease and SKIP LOCKED; dashboard/user roles cannot call this worker function.
create function public.claim_due_event_reminders(p_limit integer default 10)
returns table(id uuid,event_id uuid,user_id uuid,visit_date date,remind_at timestamptz,claim_id uuid,attempts integer)
language plpgsql security invoker set search_path = ''
as $$
begin
 update public.event_reminders r
 set status='failed',claim_id=null,lease_until=null,last_error='attempts_exhausted',updated_at=now()
 where r.status='processing' and r.lease_until<=now() and r.attempts>=3;
 return query
 with due as (
   select r.id from public.event_reminders r
   where r.attempts<3 and r.remind_at<=now() and
   ((r.status='pending' and r.next_attempt_at<=now()) or (r.status='processing' and r.lease_until<=now()))
   order by r.remind_at
   limit greatest(1,least(coalesce(p_limit,10),10)) for update skip locked
 )
 update public.event_reminders r
 set status='processing',claim_id=gen_random_uuid(),lease_until=now()+interval '3 minutes',
     attempts=r.attempts+1,updated_at=now()
 from due where r.id=due.id
 returning r.id,r.event_id,r.user_id,r.visit_date,r.remind_at,r.claim_id,r.attempts;
end
$$;
revoke all on function public.claim_due_event_reminders(integer) from public, anon, authenticated;
grant execute on function public.claim_due_event_reminders(integer) to service_role;

-- Wake the existing Vercel push infrastructure only if there is work due.
select cron.schedule('coollects-event-reminders','* * * * *',$job$
 select net.http_post(
  url:='https://coollects.com.br/api/events/reminders/dispatch',
  headers:=jsonb_build_object('Content-Type','application/json','Authorization',
   'Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='coollects_event_reminder_dispatch_token')),
  body:='{}'::jsonb,timeout_milliseconds:=60000
 )
 where exists(select 1 from public.event_reminders r
   where r.remind_at<=now() and ((r.status='pending' and r.next_attempt_at<=now()) or
   (r.status='processing' and r.lease_until<=now())));
$job$);
