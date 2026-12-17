-- Dorm Storage Stock Tracker: initial schema, stock view, non-negative trigger, and RLS policies

create extension if not exists pgcrypto;

-- 1. Tables
create table public.items (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  unit text not null check (unit in ('adet', 'paket', 'koli')),
  yellow_threshold integer not null default 0 check (yellow_threshold >= 0),
  red_threshold integer not null default 0 check (red_threshold >= 0 and red_threshold <= yellow_threshold),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  role text not null check (role in ('keeper', 'manager')),
  created_at timestamptz not null default now()
);

create table public.movements (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete restrict,
  qty integer not null,
  type text not null check (type in ('in', 'out', 'adjust')),
  note text,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint movements_qty_matches_type check (
    (type = 'in' and qty > 0)
    or (type = 'out' and qty < 0)
    or (type = 'adjust' and qty <> 0)
  )
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  keys jsonb not null check (keys ? 'p256dh' and keys ? 'auth'),
  created_at timestamptz not null default now()
);

create index idx_movements_item_created_at
  on public.movements (item_id, created_at desc);

create index idx_movements_created_by_created_at
  on public.movements (created_by, created_at desc);

create index idx_push_subscriptions_user_id
  on public.push_subscriptions (user_id);

-- 2. Non-negative stock invariant (race-safe via row lock on parent item)
create or replace function public.enforce_non_negative_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  current_qty integer;
  target_item_id uuid;
begin
  target_item_id := coalesce(new.item_id, old.item_id);

  -- Serialize concurrent movements on the same item
  perform 1 from public.items where id = target_item_id for update;

  select coalesce(sum(qty), 0)::integer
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

create trigger trg_movements_non_negative_stock
  before insert or delete on public.movements
  for each row
  execute function public.enforce_non_negative_stock();

-- 3. Derived stock levels view
create or replace view public.stock_levels
with (security_invoker = true) as
select
  i.id as item_id,
  coalesce(sum(m.qty), 0)::integer as current_stock,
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

-- 4. Role lookup helper for RLS (avoids recursive policy checks on profiles)
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where user_id = auth.uid();
$$;

-- 5. Row Level Security
alter table public.items enable row level security;
alter table public.profiles enable row level security;
alter table public.movements enable row level security;
alter table public.push_subscriptions enable row level security;

-- profiles: authenticated users with a profile can read profiles (e.g. name on recent movements)
create policy "profiles_select_authenticated"
  on public.profiles
  for select
  to authenticated
  using (public.current_user_role() in ('keeper', 'manager'));

-- items: both roles read; only manager creates/updates
create policy "items_select_authenticated"
  on public.items
  for select
  to authenticated
  using (public.current_user_role() in ('keeper', 'manager'));

create policy "items_insert_manager"
  on public.items
  for insert
  to authenticated
  with check (public.current_user_role() = 'manager');

create policy "items_update_manager"
  on public.items
  for update
  to authenticated
  using (public.current_user_role() = 'manager')
  with check (public.current_user_role() = 'manager');

-- movements: both roles read; keeper inserts own; keeper deletes own within 24h
create policy "movements_select_authenticated"
  on public.movements
  for select
  to authenticated
  using (public.current_user_role() in ('keeper', 'manager'));

create policy "movements_insert_keeper"
  on public.movements
  for insert
  to authenticated
  with check (
    public.current_user_role() = 'keeper'
    and created_by = auth.uid()
  );

create policy "movements_delete_keeper_own_24h"
  on public.movements
  for delete
  to authenticated
  using (
    public.current_user_role() = 'keeper'
    and created_by = auth.uid()
    and created_at >= now() - interval '24 hours'
  );

-- push_subscriptions: users manage only their own subscriptions
create policy "push_subscriptions_select_own"
  on public.push_subscriptions
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "push_subscriptions_insert_own"
  on public.push_subscriptions
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and public.current_user_role() in ('keeper', 'manager')
  );

create policy "push_subscriptions_update_own"
  on public.push_subscriptions
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "push_subscriptions_delete_own"
  on public.push_subscriptions
  for delete
  to authenticated
  using (auth.uid() = user_id);
