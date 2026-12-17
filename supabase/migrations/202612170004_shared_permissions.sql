-- Grant both keeper and manager full operational permissions on items and movements,
-- and allow deleting items cleanly by cascading their movement history.

alter table public.movements
  drop constraint if exists movements_item_id_fkey;

alter table public.movements
  add constraint movements_item_id_fkey
  foreign key (item_id) references public.items(id) on delete cascade;

-- Items: both keeper and manager can view, create, update, and delete
drop policy if exists "items_select_authenticated" on public.items;
drop policy if exists "items_insert_manager" on public.items;
drop policy if exists "items_update_manager" on public.items;
drop policy if exists "items_delete_authenticated" on public.items;

create policy "items_select_authenticated"
  on public.items
  for select
  to authenticated
  using (public.current_user_role() in ('keeper', 'manager'));

create policy "items_insert_authenticated"
  on public.items
  for insert
  to authenticated
  with check (public.current_user_role() in ('keeper', 'manager'));

create policy "items_update_authenticated"
  on public.items
  for update
  to authenticated
  using (public.current_user_role() in ('keeper', 'manager'))
  with check (public.current_user_role() in ('keeper', 'manager'));

create policy "items_delete_authenticated"
  on public.items
  for delete
  to authenticated
  using (public.current_user_role() in ('keeper', 'manager'));

-- Movements: both keeper and manager can view, insert, and delete
-- (non-negative stock invariant remains enforced by trg_movements_non_negative_stock)
drop policy if exists "movements_select_authenticated" on public.movements;
drop policy if exists "movements_insert_keeper" on public.movements;
drop policy if exists "movements_delete_keeper_own_24h" on public.movements;

create policy "movements_select_authenticated"
  on public.movements
  for select
  to authenticated
  using (public.current_user_role() in ('keeper', 'manager'));

create policy "movements_insert_authenticated"
  on public.movements
  for insert
  to authenticated
  with check (
    public.current_user_role() in ('keeper', 'manager')
    and created_by = auth.uid()
  );

create policy "movements_delete_authenticated"
  on public.movements
  for delete
  to authenticated
  using (public.current_user_role() in ('keeper', 'manager'));
