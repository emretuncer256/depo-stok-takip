import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeBatchEntries } from './batch.ts';

test('batch entries normalize decimal amounts and use stable item ordering', () => {
  assert.deepEqual(normalizeBatchEntries([
    { itemId: 'b', amount: 1.256 },
    { itemId: 'a', amount: 0.5 },
  ]), {
    ok: true,
    entries: [
      { itemId: 'a', amount: 0.5 },
      { itemId: 'b', amount: 1.26 },
    ],
  });
});

test('batch validation rejects duplicate products, empty quantities and oversized batches', () => {
  assert.equal(normalizeBatchEntries([]).ok, false);
  assert.equal(normalizeBatchEntries([
    { itemId: 'a', amount: 1 },
    { itemId: 'a', amount: 2 },
  ]).ok, false);
  assert.equal(normalizeBatchEntries([{ itemId: 'a', amount: 0.001 }]).ok, false);
  assert.equal(normalizeBatchEntries(
    Array.from({ length: 101 }, (_, index) => ({ itemId: String(index), amount: 1 }))
  ).ok, false);
});
