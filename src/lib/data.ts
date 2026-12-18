import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { attachStockLevels, sortItemsByPriority } from '@/lib/stock';
import { normalizeClockTime } from '@/lib/notification-times';
import type {
  Item,
  ItemWithStock,
  Movement,
  NotificationSettings,
  StockLevel,
} from '@/lib/types';

export interface RecentMovementView extends Movement {
  item_name: string;
  item_unit: string;
  created_by_name: string;
}

export async function fetchItemsWithStock(options?: {
  activeOnly?: boolean;
}): Promise<ItemWithStock[]> {
  await connection();
  const supabase = await createClient();

  let itemsQuery = supabase
    .from('items')
    .select('id, name, stock_kind, unit, yellow_threshold, red_threshold, is_active, incoming_status, incoming_qty, incoming_expected_date, incoming_note, created_at')
    .order('name', { ascending: true });

  if (options?.activeOnly) {
    itemsQuery = itemsQuery.eq('is_active', true);
  }

  const [{ data: items, error: itemsError }, { data: levels, error: levelsError }] =
    await Promise.all([
      itemsQuery.returns<Item[]>(),
      supabase
        .from('stock_levels')
        .select('item_id, current_stock, avg_daily_usage, days_left')
        .returns<StockLevel[]>(),
    ]);

  if (itemsError) {
    throw new Error(`Malzemeler yüklenemedi: ${itemsError.message}`);
  }
  if (levelsError) {
    throw new Error(`Stok seviyeleri yüklenemedi: ${levelsError.message}`);
  }

  return sortItemsByPriority(attachStockLevels(items ?? [], levels ?? []));
}

export async function fetchCriticalItemCount(): Promise<number> {
  await connection();
  const supabase = await createClient();

  const [{ data: items }, { data: levels }] = await Promise.all([
    supabase
      .from('items')
      .select('id, red_threshold, incoming_status')
      .eq('is_active', true)
      .returns<Pick<Item, 'id' | 'red_threshold' | 'incoming_status'>[]>(),
    supabase
      .from('stock_levels')
      .select('item_id, current_stock')
      .returns<Pick<StockLevel, 'item_id' | 'current_stock'>[]>(),
  ]);

  const stockByItem = new Map(
    (levels ?? []).map((level) => [level.item_id, Number(level.current_stock)])
  );

  return (items ?? []).reduce((count, item) => {
    if (item.incoming_status !== 'none') return count;
    const currentStock = stockByItem.get(item.id) ?? 0;
    return currentStock < Number(item.red_threshold) ? count + 1 : count;
  }, 0);
}

export async function fetchNotificationSettings(): Promise<NotificationSettings> {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('notification_settings')
    .select(
      'yellow_alert_times, red_alert_times, activity_digest_enabled, activity_digest_time, instant_yellow_enabled, instant_red_enabled, notify_managers, notify_keepers'
    )
    .eq('id', true)
    .single<NotificationSettings>();

  if (error || !data) {
    throw new Error(`Bildirim ayarları yüklenemedi: ${error?.message ?? 'kayıt bulunamadı'}`);
  }
  return {
    ...data,
    yellow_alert_times: data.yellow_alert_times.map((time) => normalizeClockTime(time) ?? time),
    red_alert_times: data.red_alert_times.map((time) => normalizeClockTime(time) ?? time),
    activity_digest_time: normalizeClockTime(data.activity_digest_time) ?? data.activity_digest_time,
  };
}

export async function fetchRecentMovements(
  limit = 40
): Promise<RecentMovementView[]> {
  await connection();
  const supabase = await createClient();

  const { data: movements, error } = await supabase
    .from('movements')
    .select('id, item_id, qty, type, note, created_by, created_at, batch_id')
    .order('created_at', { ascending: false })
    .limit(limit)
    .returns<Movement[]>();

  if (error) {
    throw new Error(`Son hareketler yüklenemedi: ${error.message}`);
  }

  if (!movements || movements.length === 0) {
    return [];
  }

  const itemIds = [...new Set(movements.map((m) => m.item_id))];
  const userIds = [...new Set(movements.map((m) => m.created_by))];

  const [{ data: items }, { data: profiles }] = await Promise.all([
    supabase.from('items').select('id, name, unit').in('id', itemIds),
    supabase.from('profiles').select('user_id, name').in('user_id', userIds),
  ]);

  const itemMap = new Map((items ?? []).map((i) => [i.id, i]));
  const profileMap = new Map((profiles ?? []).map((p) => [p.user_id, p.name]));

  return movements.map((m) => {
    const item = itemMap.get(m.item_id);
    return {
      ...m,
      qty: Number(m.qty),
      item_name: item?.name ?? 'Silinmiş / Bilinmeyen Malzeme',
      item_unit: item?.unit ?? 'adet',
      created_by_name: profileMap.get(m.created_by) ?? 'Kullanıcı',
    };
  });
}
