-- Keep one pending state and complete it explicitly from the warehouse.
alter table public.items drop constraint items_incoming_status_qty_check;
alter table public.items drop constraint items_incoming_status_check;
update public.items set incoming_status = 'ordered' where incoming_status = 'procured';
alter table public.items add constraint items_incoming_status_check
  check (incoming_status in ('none', 'ordered'));
alter table public.items add constraint items_incoming_status_qty_check check (
  (incoming_status = 'none' and incoming_qty is null
    and incoming_expected_date is null and incoming_note is null)
  or (incoming_status = 'ordered' and (incoming_qty is null or incoming_qty > 0))
);

-- Ordinary stock entries should not implicitly complete an order.
drop trigger trg_decrease_incoming_qty_on_receipt on public.movements;

create function public.complete_supply_order(p_item_id uuid, p_received_qty numeric default null)
returns void
language plpgsql
set search_path = ''
as $$
declare
  current_status text;
begin
  if auth.uid() is null then
    raise exception 'Oturum gerekli.';
  end if;
  if p_received_qty is not null and
     (p_received_qty <= 0 or p_received_qty > 9999999999.99
       or p_received_qty <> round(p_received_qty, 2)) then
    raise exception 'Gelen miktar geçersiz.';
  end if;
  select incoming_status into current_status
    from public.items where id = p_item_id for update;
  if not found or current_status <> 'ordered' then
    raise exception 'Bekleyen sipariş bulunamadı.';
  end if;

  update public.items set incoming_status = 'none', incoming_qty = null,
    incoming_expected_date = null, incoming_note = null
    where id = p_item_id;

  if p_received_qty is not null then
    insert into public.movements (item_id, qty, type, note, created_by)
    values (p_item_id, p_received_qty, 'in', 'Tedarik geldi', auth.uid());
  end if;
end;
$$;
