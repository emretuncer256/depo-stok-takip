-- Inventory batch records, replenishment tracking and configurable push alerts.

alter table public.items
  add column incoming_status text not null default 'none'
    check (incoming_status in ('none', 'ordered', 'procured')),
  add column incoming_qty numeric(12, 2)
    check (incoming_qty is null or incoming_qty > 0),
  add column incoming_expected_date date,
  add column incoming_note text,
  add constraint items_incoming_status_qty_check check (
    (incoming_status = 'none' and incoming_qty is null
      and incoming_expected_date is null and incoming_note is null)
    or (incoming_status in ('ordered', 'procured')
      and (incoming_qty is null or incoming_qty > 0))
  );

alter table public.movements
  add column batch_id uuid not null default gen_random_uuid();

create index idx_movements_batch_id on public.movements (batch_id);

create table public.notification_settings (
  id boolean primary key default true check (id),
  yellow_alert_times time[] not null default array[time '09:00'],
  red_alert_times time[] not null default array[time '09:00', time '13:00', time '18:00'],
  activity_digest_enabled boolean not null default true,
  activity_digest_time time not null default time '18:30',
  instant_yellow_enabled boolean not null default true,
  instant_red_enabled boolean not null default true,
  notify_managers boolean not null default true,
  notify_keepers boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint notification_settings_yellow_times_count check (
    cardinality(yellow_alert_times) <= 5
    and array_position(yellow_alert_times, null) is null
  ),
  constraint notification_settings_red_times_count check (
    cardinality(red_alert_times) <= 5
    and array_position(red_alert_times, null) is null
  )
);

insert into public.notification_settings (id) values (true)
on conflict (id) do nothing;

alter table public.notification_settings enable row level security;
revoke all on public.notification_settings from anon, authenticated;
grant select, update on public.notification_settings to authenticated;

create policy notification_settings_select_manager
  on public.notification_settings for select to authenticated
  using (public.current_user_role() = 'manager');

create policy notification_settings_update_manager
  on public.notification_settings for update to authenticated
  using (public.current_user_role() = 'manager')
  with check (public.current_user_role() = 'manager');

create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,
  batch_id uuid,
  event_type text not null check (event_type in ('red', 'yellow', 'daily')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  attempts integer not null default 0,
  last_error text
);

create index idx_notification_outbox_pending
  on public.notification_outbox (created_at)
  where sent_at is null;

alter table public.notification_outbox enable row level security;
revoke all on public.notification_outbox from anon, authenticated;
grant all on public.notification_outbox to service_role;

create or replace function public.decrease_incoming_qty_on_receipt()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.type = 'in' then
    update public.items
    set incoming_qty = case
          when incoming_qty <= new.qty then null
          else incoming_qty - new.qty
        end,
        incoming_status = case
          when incoming_qty <= new.qty then 'none'
          else incoming_status
        end,
        incoming_expected_date = case
          when incoming_qty <= new.qty then null
          else incoming_expected_date
        end,
        incoming_note = case
          when incoming_qty <= new.qty then null
          else incoming_note
        end
    where id = new.item_id
      and incoming_status <> 'none'
      and incoming_qty is not null;
  end if;

  return new;
end;
$$;

create trigger trg_decrease_incoming_qty_on_receipt
  before insert on public.movements
  for each row execute function public.decrease_incoming_qty_on_receipt();

create or replace function public.enqueue_stock_threshold_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  item_row record;
  current_qty numeric;
  previous_qty numeric;
  previous_status text;
  current_status text;
  event_type text;
  is_enabled boolean;
begin
  select i.name, i.is_active, i.red_threshold, i.yellow_threshold,
         i.incoming_status, coalesce(sum(m.qty), 0) as current_qty
    into item_row
  from public.items i
  left join public.movements m on m.item_id = i.id
  where i.id = new.item_id
  group by i.id;

  if not found or not item_row.is_active or item_row.incoming_status <> 'none' then
    return new;
  end if;

  current_qty := item_row.current_qty;
  previous_qty := current_qty - new.qty;
  previous_status := case
    when previous_qty < item_row.red_threshold then 'red'
    when previous_qty < item_row.yellow_threshold then 'yellow'
    else 'green'
  end;
  current_status := case
    when current_qty < item_row.red_threshold then 'red'
    when current_qty < item_row.yellow_threshold then 'yellow'
    else 'green'
  end;

  if current_status = 'red' and previous_status <> 'red' then
    event_type := 'red';
  elsif current_status = 'yellow' and previous_status = 'green' then
    event_type := 'yellow';
  else
    return new;
  end if;

  select case event_type
      when 'red' then instant_red_enabled
      else instant_yellow_enabled
    end
    into is_enabled
  from public.notification_settings
  where id = true;

  if coalesce(is_enabled, false) then
    insert into public.notification_outbox (
      event_key, batch_id, event_type, payload
    ) values (
      new.id::text || ':' || event_type,
      new.batch_id,
      event_type,
      jsonb_build_object(
        'items', jsonb_build_array(jsonb_build_object(
          'id', new.item_id,
          'name', item_row.name,
          'stock', current_qty,
          'status', current_status
        ))
      )
    );
  end if;

  return new;
end;
$$;

create trigger trg_enqueue_stock_threshold_notification
  after insert on public.movements
  for each row execute function public.enqueue_stock_threshold_notification();

revoke execute on function public.decrease_incoming_qty_on_receipt()
  from public, anon, authenticated, service_role;
revoke execute on function public.enqueue_stock_threshold_notification()
  from public, anon, authenticated, service_role;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.reschedule_stock_notifications()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  job record;
  alert_time time;
  utc_time time;
begin
  for job in
    select jobid from cron.job where jobname like 'stock-notify-%'
  loop
    perform cron.unschedule(job.jobid);
  end loop;

  for alert_time in
    select distinct scheduled_time
    from public.notification_settings s
    cross join lateral unnest(
      s.yellow_alert_times || s.red_alert_times ||
      case when s.activity_digest_enabled
        then array[s.activity_digest_time]
        else array[]::time[]
      end
    ) as times(scheduled_time)
    where s.id = true
  loop
    -- pg_cron runs on UTC; application preferences use Europe/Istanbul (UTC+3).
    utc_time := alert_time - interval '3 hours';
    perform cron.schedule(
      'stock-notify-' || to_char(alert_time, 'HH24MI'),
      to_char(utc_time, 'MI HH24') || ' * * *',
      'select public.trigger_stock_alerts(''scheduled'');'
    );
  end loop;
end;
$$;

create or replace function public.reschedule_stock_notifications_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.reschedule_stock_notifications();
  return new;
end;
$$;

revoke execute on function private.reschedule_stock_notifications()
  from public, anon, authenticated, service_role;
revoke execute on function public.reschedule_stock_notifications_trigger()
  from public, anon, authenticated, service_role;

create trigger trg_reschedule_stock_notifications
  after insert or update on public.notification_settings
  for each row execute function public.reschedule_stock_notifications_trigger();

-- Replace fixed schedules with settings-driven private pg_cron jobs.
do $$
declare
  job record;
begin
  for job in
    select jobid from cron.job
    where jobname in (
      'stock-alerts-0900-trt',
      'stock-alerts-1300-trt',
      'stock-alerts-1800-trt'
    )
  loop
    perform cron.unschedule(job.jobid);
  end loop;
end;
$$;

select private.reschedule_stock_notifications();
