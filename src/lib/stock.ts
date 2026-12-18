import type {
  Item,
  ItemWithStock,
  Movement,
  StockKind,
  StockLevel,
  StockStatus,
} from './types';

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

const STATUS_PRIORITY: Record<StockStatus, number> = {
  red: 0,
  yellow: 1,
  green: 2,
};

export const STOCK_KIND_LABELS: Record<StockKind, string> = {
  liquid: 'Sıvı',
  standard: 'Adet / Koli',
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Formats a stock quantity cleanly in Turkish locale (e.g. 2, 0,5, 1,25).
 */
export function formatQty(value: number): string {
  const rounded = round2(value);
  return Number.isInteger(rounded)
    ? rounded.toString()
    : rounded.toLocaleString('tr-TR', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      });
}

/**
 * Classifies stock level against item thresholds.
 * Red takes strict precedence over yellow.
 */
export function getStockStatus(
  currentStock: number,
  yellowThreshold: number,
  redThreshold: number
): StockStatus {
  if (currentStock < redThreshold) {
    return 'red';
  }
  if (currentStock < yellowThreshold) {
    return 'yellow';
  }
  return 'green';
}

/**
 * Pure mirror of the Postgres `stock_levels` view calculation for unit testing
 * and optimistic client previews.
 */
export function calculateStockSummary(
  itemId: string,
  movements: Pick<Movement, 'item_id' | 'qty' | 'type' | 'created_at'>[],
  now: Date = new Date()
): StockLevel {
  const cutoffMs = now.getTime() - FOURTEEN_DAYS_MS;
  let currentStock = 0;
  let recentOutTotal = 0;

  for (const m of movements) {
    if (m.item_id !== itemId) continue;
    currentStock += Number(m.qty);

    if (m.type === 'out' && new Date(m.created_at).getTime() >= cutoffMs) {
      recentOutTotal += -Number(m.qty);
    }
  }

  currentStock = round2(currentStock);

  const avgDailyUsage =
    recentOutTotal > 0 ? round2(recentOutTotal / 14) : 0;

  const daysLeft =
    avgDailyUsage > 0
      ? Math.round((currentStock / (recentOutTotal / 14)) * 10) / 10
      : null;

  return {
    item_id: itemId,
    current_stock: currentStock,
    avg_daily_usage: avgDailyUsage,
    days_left: daysLeft,
  };
}

export function attachStockLevels(
  items: Item[],
  levels: StockLevel[]
): ItemWithStock[] {
  const levelMap = new Map(levels.map((l) => [l.item_id, l]));

  return items.map((item) => {
    const level = levelMap.get(item.id);
    const current_stock = round2(Number(level?.current_stock ?? 0));
    const avg_daily_usage = round2(Number(level?.avg_daily_usage ?? 0));
    const days_left =
      level?.days_left !== null && level?.days_left !== undefined
        ? Number(level.days_left)
        : null;

    return {
      ...item,
      yellow_threshold: Number(item.yellow_threshold),
      red_threshold: Number(item.red_threshold),
      current_stock,
      avg_daily_usage,
      days_left,
      status: getStockStatus(
        current_stock,
        Number(item.yellow_threshold),
        Number(item.red_threshold)
      ),
    };
  });
}

export function sortItemsByPriority(items: ItemWithStock[]): ItemWithStock[] {
  return [...items].sort((a, b) => {
    const statusDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
    if (statusDiff !== 0) return statusDiff;

    if (a.days_left !== null && b.days_left !== null) {
      if (a.days_left !== b.days_left) return a.days_left - b.days_left;
    } else if (a.days_left !== null) {
      return -1;
    } else if (b.days_left !== null) {
      return 1;
    }

    return a.name.localeCompare(b.name, 'tr');
  });
}

export interface AlertDigest {
  level: 'red' | 'yellow';
  title: string;
  body: string;
  itemIds: string[];
}

/**
 * Builds one combined digest notification per alert level.
 * Items in `red` are never included in `yellow`.
 */
export function buildAlertDigests(items: ItemWithStock[]): {
  red: AlertDigest | null;
  yellow: AlertDigest | null;
} {
  const active = items.filter(
    (item) => item.is_active && item.incoming_status === 'none'
  );
  const redItems = active.filter((item) => item.status === 'red');
  const yellowItems = active.filter((item) => item.status === 'yellow');

  const formatDigest = (
    level: 'red' | 'yellow',
    list: ItemWithStock[]
  ): AlertDigest | null => {
    if (list.length === 0) return null;

    const previewNames = list.slice(0, 4).map((i) => i.name);
    const remaining = list.length - previewNames.length;
    const summaryNames =
      remaining > 0
        ? `${previewNames.join(', ')} (+${remaining})`
        : previewNames.join(', ');

    const label = level === 'red' ? 'kritik' : 'azalıyor';
    return {
      level,
      title: level === 'red' ? 'Kritik Stok Uyarısı' : 'Azalan Stok Uyarısı',
      body: `${list.length} ürün ${label}: ${summaryNames}`,
      itemIds: list.map((i) => i.id),
    };
  };

  return {
    red: formatDigest('red', redItems),
    yellow: formatDigest('yellow', yellowItems),
  };
}

export interface StockShareOptions {
  statuses: StockStatus[];
  includeStock: boolean;
  includeThresholds: boolean;
  includeDaysLeft: boolean;
  includeIncoming: boolean;
}

export function buildStockShareText(
  items: ItemWithStock[],
  options: StockShareOptions,
  now: Date = new Date()
): string {
  const active = sortItemsByPriority(items.filter((item) => item.is_active));
  const dateStr = now.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Europe/Istanbul',
  });
  const lines = [`Yurt Depo Stok Durumu (${dateStr})`];
  const statusMeta: { status: StockStatus; title: string }[] = [
    { status: 'red', title: 'KRİTİK' },
    { status: 'yellow', title: 'AZALIYOR' },
    { status: 'green', title: 'YETERLİ' },
  ];
  let listedCount = 0;

  for (const group of statusMeta) {
    if (!options.statuses.includes(group.status)) continue;
    const groupItems = active.filter(
      (item) =>
        item.incoming_status === 'none' && item.status === group.status
    );
    if (groupItems.length === 0) continue;

    lines.push('', `${group.title} (${groupItems.length}):`);
    for (const item of groupItems) {
      const details: string[] = [];
      if (options.includeStock) {
        details.push(`${formatQty(item.current_stock)} ${item.unit}`);
      }
      if (options.includeThresholds) {
        details.push(
          `eşik sarı ${formatQty(item.yellow_threshold)}, kırmızı ${formatQty(item.red_threshold)} ${item.unit}`
        );
      }
      if (options.includeDaysLeft && item.days_left !== null) {
        details.push(`tahmini ${formatQty(item.days_left)} gün`);
      }
      lines.push(`- ${item.name}${details.length ? `: ${details.join(' · ')}` : ''}`);
      listedCount++;
    }
  }

  if (options.includeIncoming) {
    const incomingItems = active.filter(
      (item) => item.incoming_status !== 'none'
    );
    if (incomingItems.length > 0) {
      lines.push('', `TEDARİK BEKLENİYOR (${incomingItems.length}):`);
      for (const item of incomingItems) {
        const details = [
          item.incoming_status === 'ordered' ? 'Sipariş verildi' : 'Temin edildi',
        ];
        if (options.includeStock) {
          details.push(`mevcut stok ${formatQty(item.current_stock)} ${item.unit}`);
        }
        if (item.incoming_qty !== null) {
          details.push(`beklenen ${formatQty(item.incoming_qty)} ${item.unit}`);
        }
        if (item.incoming_expected_date) {
          details.push(
            `beklenen tarih ${new Date(`${item.incoming_expected_date}T12:00:00`).toLocaleDateString('tr-TR')}`
          );
        }
        lines.push(`- ${item.name}: ${details.join(' · ')}`);
        listedCount++;
      }
    }
  }

  if (listedCount === 0) {
    lines.push('', 'Seçilen ölçütlerde ürün bulunamadı.');
  }

  return lines.join('\n');
}

export function buildOrderListText(
  items: ItemWithStock[],
  now: Date = new Date()
): string {
  return buildStockShareText(
    items,
    {
      statuses: ['red', 'yellow'],
      includeStock: true,
      includeThresholds: false,
      includeDaysLeft: false,
      includeIncoming: false,
    },
    now
  ).replace('Yurt Depo Stok Durumu', 'Yurt Depo Sipariş Listesi');
}
