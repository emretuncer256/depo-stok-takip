import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAlertDigests,
  buildOrderListText,
  buildStockShareText,
  calculateStockSummary,
  formatQty,
  getStockStatus,
  sortItemsByPriority,
} from './stock.ts';
import type { ItemWithStock } from './types.ts';

function makeItem(overrides: Partial<ItemWithStock>): ItemWithStock {
  return {
    id: 'item-1',
    name: 'Sıvı Sabun',
    stock_kind: 'liquid',
    unit: 'bidon',
    yellow_threshold: 6,
    red_threshold: 2,
    is_active: true,
    incoming_status: 'none',
    incoming_qty: null,
    incoming_expected_date: null,
    incoming_note: null,
    created_at: '2026-12-01T00:00:00Z',
    current_stock: 10,
    avg_daily_usage: 1,
    days_left: 10,
    status: 'green',
    ...overrides,
  };
}

test('getStockStatus respects strict red/yellow boundaries including fractions', () => {
  assert.equal(getStockStatus(1.5, 6, 2), 'red');
  assert.equal(getStockStatus(2, 6, 2), 'yellow');
  assert.equal(getStockStatus(5.5, 6, 2), 'yellow');
  assert.equal(getStockStatus(6, 6, 2), 'green');
  assert.equal(getStockStatus(0, 6, 2), 'red');
});

test('calculateStockSummary sums fractional movements and 14-day out usage', () => {
  const now = new Date('2026-12-17T12:00:00Z');
  const summary = calculateStockSummary(
    'a',
    [
      { item_id: 'a', qty: 5.5, type: 'in', created_at: '2026-11-20T10:00:00Z' },
      { item_id: 'a', qty: -1, type: 'out', created_at: '2026-11-25T10:00:00Z' },
      { item_id: 'a', qty: -3.5, type: 'out', created_at: '2026-12-10T10:00:00Z' },
      { item_id: 'a', qty: -0.25, type: 'adjust', created_at: '2026-12-12T10:00:00Z' },
      { item_id: 'b', qty: 99, type: 'in', created_at: '2026-12-12T10:00:00Z' },
    ],
    now
  );

  assert.equal(summary.current_stock, 0.75);
  assert.equal(summary.avg_daily_usage, 0.25);
  assert.equal(summary.days_left, 3);
});

test('buildAlertDigests separates red and yellow without overlap and ignores inactive', () => {
  const items: ItemWithStock[] = [
    makeItem({ id: '1', name: 'Sabun', status: 'red', current_stock: 1 }),
    makeItem({ id: '2', name: 'Porçöz', status: 'red', current_stock: 0 }),
    makeItem({ id: '3', name: 'Peçete', status: 'yellow', current_stock: 4 }),
    makeItem({ id: '4', name: 'Arşivli Malzeme', status: 'red', is_active: false }),
    makeItem({ id: '6', name: 'Sipariş Yolda', status: 'red', incoming_status: 'ordered', incoming_qty: 5 }),
    makeItem({ id: '5', name: 'Deterjan', status: 'green', current_stock: 12 }),
  ];

  const digests = buildAlertDigests(items);
  assert.ok(digests.red);
  assert.equal(digests.red.body, '2 malzeme kritik: Sabun, Porçöz');
  assert.deepEqual(digests.red.itemIds, ['1', '2']);

  assert.ok(digests.yellow);
  assert.equal(digests.yellow.body, '1 malzeme azalıyor: Peçete');
  assert.deepEqual(digests.yellow.itemIds, ['3']);
});

test('stock share excludes incoming items from warning groups and can list procurement details separately', () => {
  const text = buildOrderListText(
    [
      makeItem({ id: '1', name: 'Kritik Sabun', status: 'red', current_stock: 1 }),
      makeItem({
        id: '2',
        name: 'Sipariş Yolda Sabun',
        status: 'red',
        current_stock: 0,
        incoming_status: 'ordered',
        incoming_qty: 6,
        incoming_expected_date: '2026-12-20',
      }),
    ],
    new Date('2026-12-17T10:00:00Z')
  );
  assert.match(text, /Kritik Sabun/);
  assert.doesNotMatch(text, /Sipariş Yolda Sabun/);

  const procurementText = buildStockShareText(
    [
      makeItem({
        id: '2',
        name: 'Sipariş Yolda Sabun',
        status: 'red',
        current_stock: 0,
        incoming_status: 'ordered',
        incoming_qty: 6,
      }),
    ],
    {
      statuses: ['red'],
      includeStock: true,
      includeThresholds: true,
      includeDaysLeft: false,
      includeIncoming: true,
    }
  );
  assert.match(procurementText, /TEDARİK BEKLENİYOR/);
  assert.match(procurementText, /beklenen 6 bidon/);
});

test('sortItemsByPriority orders red -> yellow -> green and shortest days_left first', () => {
  const sorted = sortItemsByPriority([
    makeItem({ id: 'g', name: 'Yeşil', status: 'green', days_left: 20 }),
    makeItem({ id: 'y2', name: 'Sarı B', status: 'yellow', days_left: 5 }),
    makeItem({ id: 'y1', name: 'Sarı A', status: 'yellow', days_left: 2 }),
    makeItem({ id: 'r', name: 'Kırmızı', status: 'red', days_left: 1 }),
  ]);

  assert.deepEqual(
    sorted.map((i) => i.id),
    ['r', 'y1', 'y2', 'g']
  );
});

test('buildOrderListText and formatQty render Turkish fractions cleanly', () => {
  assert.equal(formatQty(2), '2');
  assert.equal(formatQty(0.5), '0,5');
  assert.equal(formatQty(1.25), '1,25');

  const text = buildOrderListText(
    [
      makeItem({ id: '1', name: 'Sabun', unit: 'bidon', current_stock: 0.5, status: 'red' }),
      makeItem({ id: '2', name: 'Peçete', unit: 'koli', current_stock: 4, status: 'yellow' }),
    ],
    new Date('2026-12-17T10:00:00Z')
  );

  assert.match(text, /Yurt Depo Sipariş Listesi/);
  assert.match(text, /KRİTİK \(1\):\n- Sabun: 0,5 bidon/);
  assert.match(text, /AZALIYOR \(1\):\n- Peçete: 4 koli/);
});
