-- The alert trigger is called by pg_cron as its owner, not through the Data API.
revoke execute on function public.trigger_stock_alerts(text)
  from public, anon, authenticated, service_role;

-- All relations in the SECURITY DEFINER function are schema-qualified.
alter function public.trigger_stock_alerts(text)
  set search_path = '';

-- Support the global newest-movements query without scanning and sorting history.
create index if not exists idx_movements_created_at
  on public.movements (created_at desc);
