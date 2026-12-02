-- The individual recognition flow was restored to synchronous requests in commit #55.
-- That commit removed /api/cron/recognition and client polling, but the earlier
-- migration left this pg_cron job scheduled. Remove only the obsolete scheduler
-- entry; preserve recognition_jobs and its historical records for safe review.
do $$
declare
  scheduled_job record;
begin
  for scheduled_job in
    select jobid
    from cron.job
    where jobname = 'coollects-recognition-worker'
  loop
    perform cron.unschedule(scheduled_job.jobid);
  end loop;
end;
$$;
