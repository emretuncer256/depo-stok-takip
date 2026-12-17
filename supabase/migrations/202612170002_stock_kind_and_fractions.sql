-- Add stock_kind ('liquid' | 'standard'), 'bidon' unit, and numeric(10,2) quantities
-- so liquid items support fractional entries (e.g. 0.5 bidon).

drop view if exists public.stock_levels;

alter table public.items
  add column if not exists stock_kind text not null default 'standard'
  check (stock_kind in ('liquid', 'standard'));

alter table public.items
  drop constraint if exists items_unit_check;

alter table public.items
  add constraint items_unit_check
  check (unit in ('adet', 'paket', 'koli', 'bidon'));

alter table public.items
  drop constraint if exists items_yellow_threshold_check,
  drop constraint if exists items_red_threshold_check,
  drop constraint if exists items_check;

alter table public.items
  alter column yellow_threshold type numeric(10, 2) using yellow_threshold::numeric(10, 2),
  alter column red_threshold type numeric(10, 2) using red_threshold::numeric(10, 2);

alter table public.items
  add constraint items_yellow_threshold_check check (yellow_threshold >= 0),
  add constraint items_red_threshold_check check (red_threshold >= 0 and red_threshold <= yellow_threshold);

alter table public.movements
  drop constraint if exists movements_qty_matches_type;

alter table public.movements
  alter column qty type numeric(10, 2) using qty::numeric(10, 2);

alter table public.movements
  add constraint movements_qty_matches_type check (
    (type = 'in' and qty > 0)
    or (type = 'out' and qty < 0)
    or (type = 'adjust' and qty <> 0)
  );

create or replace function public.enforce_non_negative_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  current_qty numeric(10, 2);
  target_item_id uuid;
begin
  target_item_id := coalesce(new.item_id, old.item_id);

  perform 1 from public.items where id = target_item_id for update;

  select coalesce(sum(qty), 0)::numeric(10, 2)
    into current_qty
  from public.movements
  where item_id = target_item_id;

  if tg_op = 'INSERT' then
    if current_qty + new.qty < 0 then
      raise exception 'Stok sıfırın altına düşemez (mevcut: %, işlem: %)', current_qty, new.qty
        using errcode = 'check_violation';
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    if current_qty - old.qty < 0 then
      raise exception 'Bu işlem geri alınırsa stok sıfırın altına düşer'
        using errcode = 'check_violation';
    end if;
    return old;
  end if;

  return null;
end;
$$;

create or replace view public.stock_levels
with (security_invoker = true) as
select
  i.id as item_id,
  coalesce(sum(m.qty), 0)::numeric(10, 2) as current_stock,
  round(
    coalesce(
      sum(
        case
          when m.type = 'out'
            and m.created_at >= now() - interval '14 days'
          then -m.qty
          else 0
        end
      ),
      0
    )::numeric / 14.0,
    2
  ) as avg_daily_usage,
  case
    when coalesce(
      sum(
        case
          when m.type = 'out'
            and m.created_at >= now() - interval '14 days'
          then -m.qty
          else 0
        end
      ),
      0
    ) > 0
    then round(
      coalesce(sum(m.qty), 0)::numeric
      / (
        sum(
          case
            when m.type = 'out'
              and m.created_at >= now() - interval '14 days'
            then -m.qty
            else 0
          end
        )::numeric / 14.0
      ),
      1
    )
    else null
  end as days_left
from public.items i
left join public.movements m on m.item_id = i.id
group by i.id;
