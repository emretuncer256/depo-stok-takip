-- Scheduled manager stock alert digests using pg_cron + pg_net.
-- Target timezone: Europe/Istanbul (UTC+3, no DST):
--   09:00 TRT -> 06:00 UTC (morning: red + yellow digests)
--   13:00 TRT -> 10:00 UTC (red_only)
--   18:00 TRT -> 15:00 UTC (red_only)
--
-- Before alerts fire in production, store these two secrets in Supabase Vault (SQL Editor):
--   select vault.create_secret('https://<PROJECT_REF>.supabase.co/functions/v1/send-stock-alerts', 'alert_function_url');
--   select vault.create_secret('<YOUR_RANDOM_CRON_SECRET>', 'cron_secret');

create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function public.trigger_stock_alerts(alert_mode text)
returns void
language plpgsql
security definer
set search_path = public, vault, net
as $$
declare
  fn_url text;
  secret_val text;
begin
  select decrypted_secret into fn_url
  from vault.decrypted_secrets
  where name = 'alert_function_url'
  limit 1;

  select decrypted_secret into secret_val
  from vault.decrypted_secrets
  where name = 'cron_secret'
  limit 1;

  if fn_url is null or secret_val is null then
    return;
  end if;

  perform net.http_post(
    url := fn_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || secret_val
    ),
    body := jsonb_build_object('mode', alert_mode)
  );
end;
$$;

-- Idempotently replace cron jobs
do $$
begin
  if exists (select 1 from cron.job where jobname = 'stock-alerts-0900-trt') then
    perform cron.unschedule('stock-alerts-0900-trt');
  end if;
  if exists (select 1 from cron.job where jobname = 'stock-alerts-1300-trt') then
    perform cron.unschedule('stock-alerts-1300-trt');
  end if;
  if exists (select 1 from cron.job where jobname = 'stock-alerts-1800-trt') then
    perform cron.unschedule('stock-alerts-1800-trt');
  end if;
end;
$$;

select cron.schedule(
  'stock-alerts-0900-trt',
  '0 6 * * *',
  $$select public.trigger_stock_alerts('morning');$$
);

select cron.schedule(
  'stock-alerts-1300-trt',
  '0 10 * * *',
  $$select public.trigger_stock_alerts('red_only');$$
);

select cron.schedule(
  'stock-alerts-1800-trt',
  '0 15 * * *',
  $$select public.trigger_stock_alerts('red_only');$$
);
