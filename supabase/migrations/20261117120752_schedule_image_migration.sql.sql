/*
# Schedule one-time image migration via pg_cron

1. Purpose
- The edge function `migrate-images` fetches existing Pexels image URLs and uploads them to the `service-images` storage bucket, then updates `services.image_url` to point to the stored object.
- pg_cron is used to trigger the edge function once from inside the database, where `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` env vars are available to `pg_net`.
- The job self-deletes after running.

2. Notes
- Requires `pg_net` and `pg_cron` extensions (both already available in Supabase).
- The cron job runs once after 5 seconds and removes itself via `unschedule`.
*/

create extension if not exists pg_net;
create extension if not exists pg_cron;

create or replace function public._run_image_migration()
returns void
language plpgsql
security definer
as $$
declare
  base_url text;
  service_key text;
  req_id bigint;
begin
  base_url := current_setting('app.settings.supabase_url', true);
  service_key := current_setting('app.settings.service_role_key', true);

  if base_url is null or service_key is null then
    raise notice 'Supabase URL or service key not available via GUCs';
    return;
  end if;

  select net.http_post(
    url := base_url || '/functions/v1/migrate-images',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || service_key,
      'apikey', service_key,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  ) into req_id;

  raise notice 'Migration request id: %', req_id;
end;
$$;

grant execute on function public._run_image_migration() to anon, authenticated;

select cron.schedule(
  'one-time-image-migration',
  '5 seconds',
  $$select public._run_image_migration(); select cron.unschedule('one-time-image-migration');$$
);
