begin;

select plan(11);

select has_column('public', 'movements', 'batch_id', 'movement rows store shared batch ids');
select has_column('public', 'items', 'incoming_status', 'items support procurement state');
select is(
  (select red_alert_times from public.notification_settings where id = true),
  array[time '09:00', time '13:00', time '18:00'],
  'red alert defaults are configured'
);
select ok(
  not has_function_privilege('anon', 'public.trigger_stock_alerts(text)', 'EXECUTE'),
  'scheduler function is not callable through the public API'
);
select is(
  (select count(*)::integer from cron.job where jobname like 'stock-notify-%'),
  4,
  'distinct default alert times are scheduled once each'
);
select ok(
  exists(select 1 from cron.job
    where jobname = 'stock-notify-0900' and schedule = '00 06 * * *'),
  '09:00 Istanbul is scheduled at 06:00 UTC'
);
select ok(
  exists(select 1 from cron.job
    where jobname = 'stock-notify-1830' and schedule = '30 15 * * *'),
  '18:30 Istanbul is scheduled at 15:30 UTC'
);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values (
  '00000000-0000-0000-0000-000000000000',
  '42000000-0000-4000-8000-000000000001',
  'authenticated', 'authenticated', 'batch-test@example.invalid', '',
  now(), now(), now()
);
insert into public.profiles (user_id, name, role)
values ('42000000-0000-4000-8000-000000000001', 'Test keeper', 'keeper');
insert into public.items (
  id, name, stock_kind, unit, yellow_threshold, red_threshold,
  is_active, incoming_status, incoming_qty
) values (
  '42000000-0000-4000-8000-000000000002', 'Test item', 'standard', 'adet',
  5, 2, true, 'none', null
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '42000000-0000-4000-8000-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"42000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

insert into public.movements (
  item_id, qty, type, created_by, batch_id
) values (
  '42000000-0000-4000-8000-000000000002', 5, 'in',
  '42000000-0000-4000-8000-000000000001',
  '42000000-0000-4000-8000-000000000003'
);
insert into public.movements (
  item_id, qty, type, created_by, batch_id
) values (
  '42000000-0000-4000-8000-000000000002', -1, 'out',
  '42000000-0000-4000-8000-000000000001',
  '42000000-0000-4000-8000-000000000003'
);

reset role;
select is(
  (select count(*)::integer from public.notification_outbox
    where batch_id = '42000000-0000-4000-8000-000000000003'
      and event_type = 'yellow'),
  1,
  'crossing into yellow creates one outbox event'
);

update public.items
set incoming_status = 'ordered', incoming_qty = 3
where id = '42000000-0000-4000-8000-000000000002';
set local role authenticated;

insert into public.movements (
  item_id, qty, type, created_by, batch_id
) values (
  '42000000-0000-4000-8000-000000000002', -3, 'out',
  '42000000-0000-4000-8000-000000000001',
  '42000000-0000-4000-8000-000000000003'
);

reset role;
select is(
  (select count(*)::integer from public.notification_outbox
    where batch_id = '42000000-0000-4000-8000-000000000003'
      and event_type = 'red'),
  0,
  'products with incoming procurement suppress red threshold events'
);

set local role authenticated;
insert into public.movements (
  item_id, qty, type, created_by, batch_id
) values (
  '42000000-0000-4000-8000-000000000002', 3, 'in',
  '42000000-0000-4000-8000-000000000001',
  '42000000-0000-4000-8000-000000000003'
);
reset role;
select is(
  (select incoming_status from public.items
    where id = '42000000-0000-4000-8000-000000000002'),
  'none'::text,
  'receiving the expected amount clears procurement status'
);
select ok(
  (select incoming_qty is null from public.items
    where id = '42000000-0000-4000-8000-000000000002'),
  'received procurement quantity is cleared'
);

select * from finish();
rollback;
