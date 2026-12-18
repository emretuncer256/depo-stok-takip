import test from 'node:test';
import assert from 'node:assert/strict';
import { getIstanbulDateKey, groupMovementsByDay } from './daily.ts';
import type { RecentMovementView } from './data.ts';

function movement(overrides: Partial<RecentMovementView>): RecentMovementView {
  return {
    id: 'movement-1',
    item_id: 'item-1',
    qty: 3,
    type: 'in',
    note: null,
    created_by: 'user-1',
    created_at: '2026-12-18T07:00:00.000Z',
    batch_id: 'batch-1',
    item_name: 'Sabun',
    item_unit: 'bidon',
    created_by_name: 'Depocu',
    ...overrides,
  };
}

test('daily groups use Istanbul calendar date, including UTC midnight boundaries', () => {
  assert.equal(getIstanbulDateKey('2026-12-17T21:30:00.000Z'), '2026-12-18');
  assert.equal(getIstanbulDateKey('2026-12-17T20:59:59.000Z'), '2026-12-17');
});

test('daily summaries add per-item ins and outs while retaining batch actors', () => {
  const groups = groupMovementsByDay([
    movement({ id: 'in-1', qty: 3, batch_id: 'morning' }),
    movement({
      id: 'in-2',
      item_id: 'item-2',
      item_name: 'Peçete',
      item_unit: 'koli',
      qty: 4,
      batch_id: 'morning',
    }),
    movement({
      id: 'out-1',
      type: 'out',
      qty: -1,
      batch_id: 'evening',
      created_at: '2026-12-18T15:00:00.000Z',
      created_by_name: 'Vardiya 2',
    }),
  ]);

  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].totalsByUnit, [
    { unit: 'bidon', incoming: 3, outgoing: 1 },
    { unit: 'koli', incoming: 4, outgoing: 0 },
  ]);
  assert.equal(groups[0].batches.length, 2);
  assert.equal(groups[0].batches[0].created_by_name, 'Vardiya 2');
  assert.deepEqual(
    groups[0].items.map(({ item_name, incoming, outgoing }) => ({
      item_name,
      incoming,
      outgoing,
    })),
    [
      { item_name: 'Peçete', incoming: 4, outgoing: 0 },
      { item_name: 'Sabun', incoming: 3, outgoing: 1 },
    ]
  );
});
