import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeClockTime, normalizeClockTimes, nextAvailableClockTime } from './notification-times.ts';

test('database times and browser times use the same minute format', () => {
  assert.equal(normalizeClockTime('09:00:00'), '09:00');
  assert.equal(normalizeClockTime('18:30:00.000'), '18:30');
  assert.equal(normalizeClockTime('23:59'), '23:59');
  assert.equal(normalizeClockTime('24:00'), null);
  assert.equal(normalizeClockTime('09:99'), null);
});

test('schedules accept stored times and reject duplicates or excess entries', () => {
  assert.deepEqual(normalizeClockTimes(['18:00:00', '09:00:00']), ['09:00', '18:00']);
  assert.deepEqual(normalizeClockTimes([]), []);
  assert.equal(normalizeClockTimes(['09:00', '09:00:00']), null);
  assert.equal(normalizeClockTimes(Array(6).fill('09:00')), null);
  assert.equal(nextAvailableClockTime(['09:00', '10:00']), '11:00');
});
