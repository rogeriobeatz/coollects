-- Run as database administrator. Uses a disposable user and rolls everything back.
begin;
do $$
declare
  test_user uuid := gen_random_uuid();
  accepted boolean;
  used_count integer;
  i integer;
begin
  insert into auth.users(id, aud, role, email)
  values (test_user, 'authenticated', 'authenticated', 'quota-' || test_user || '@example.invalid');

  perform set_config('request.jwt.claim.sub', test_user::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', test_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  for i in 1..10 loop
    select public.consume_scan_quota() into accepted;
    if accepted is distinct from true then
      raise exception 'Expected scan % to be accepted', i;
    end if;
  end loop;

  select public.consume_scan_quota() into accepted;
  if accepted is distinct from false then
    raise exception 'The eleventh scan must be rejected';
  end if;

  select used into used_count
  from public.scan_quotas
  where user_id = test_user and scan_day = (now() at time zone 'utc')::date;

  if used_count <> 10 then
    raise exception 'Expected quota usage 10, got %', used_count;
  end if;
end;
$$;
rollback;
