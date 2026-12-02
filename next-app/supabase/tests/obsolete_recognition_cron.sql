-- Read-only assertion for the migration that removes the obsolete individual-recognition worker.
do $$
begin
  if exists (
    select 1
    from cron.job
    where jobname = 'coollects-recognition-worker'
  ) then
    raise exception 'Obsolete coollects-recognition-worker cron job is still scheduled';
  end if;
end;
$$;
