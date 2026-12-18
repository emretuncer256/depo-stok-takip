begin;
select plan(5);

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '43000000-0000-4000-8000-000000000001',
  'authenticated', 'authenticated', 'supply-test@example.invalid', '', now(), now());
insert into public.profiles (user_id, name, role)
values ('43000000-0000-4000-8000-000000000001', 'Test keeper', 'keeper');
insert into public.items (id, name, stock_kind, unit, yellow_threshold, red_threshold, incoming_status)
values ('43000000-0000-4000-8000-000000000002', 'Supply test', 'standard', 'adet', 5, 2, 'ordered');

set local role authenticated;
select set_config('request.jwt.claim.sub', '43000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"43000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
insert into public.movements (item_id, qty, type, created_by)
values ('43000000-0000-4000-8000-000000000002', 4, 'in', '43000000-0000-4000-8000-000000000001');
select public.complete_supply_order('43000000-0000-4000-8000-000000000002', 3);
select is((select current_stock from public.stock_levels where item_id = '43000000-0000-4000-8000-000000000002'), 7::numeric, 'received quantity adds to existing stock');
select is((select incoming_status from public.items where id = '43000000-0000-4000-8000-000000000002'), 'none'::text, 'order completes');
select is((select count(*)::integer from public.movements where item_id = '43000000-0000-4000-8000-000000000002' and note = 'Tedarik geldi'), 1, 'receipt is recorded');

update public.items set incoming_status = 'ordered' where id = '43000000-0000-4000-8000-000000000002';
select public.complete_supply_order('43000000-0000-4000-8000-000000000002', null);
select is((select current_stock from public.stock_levels where item_id = '43000000-0000-4000-8000-000000000002'), 7::numeric, 'empty quantity leaves stock unchanged');
select is((select incoming_status from public.items where id = '43000000-0000-4000-8000-000000000002'), 'none'::text, 'empty quantity completes order');
reset role;
select * from finish();
rollback;
