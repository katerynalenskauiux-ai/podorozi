import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULT_FARE, fareForKm, isNight, shareFor, splitFinal } from '../fare.ts';
import { inKyivArea, kmBetween } from '../geo.ts';

const day = new Date('2026-12-05T12:00:00Z'); // 14:00 у Києві
const night = new Date('2026-12-05T22:30:00Z'); // 00:30 у Києві

test('night surge only between 23:00 and 06:00 Kyiv time', () => {
  assert.equal(isNight(day), false);
  assert.equal(isNight(night), true);
  assert.ok(fareForKm(8, night) > fareForKm(8, day));
});

test('minimum fare applies to short rides', () => {
  assert.equal(fareForKm(0.3, day), DEFAULT_FARE.min);
});

test('fare matches the SQL formula', () => {
  // (65 + 17 * 9.67 * 1.35) = 286.9 → 287 вдень
  assert.equal(fareForKm(9.67, day), 287);
});

test('sharing is cheaper than riding alone', () => {
  const solo = fareForKm(9, night);
  const share = shareFor(9, 11, 1, 4, night);
  assert.ok(share < solo / 2, `${share} vs ${solo}`);
});

test('final split is proportional to party size', () => {
  assert.deepEqual(splitFinal(400, [1, 1, 2]), [100, 100, 200]);
  assert.deepEqual(splitFinal(0, [1, 2]), [0, 0]);
  assert.deepEqual(splitFinal(100, []), []);
});

test('distance station → Poznyaky is about 10 km', () => {
  const km = kmBetween({ latitude: 50.4407, longitude: 30.4888 }, { latitude: 50.3985, longitude: 30.634 });
  assert.ok(km > 9 && km < 12, String(km));
});

test('Kyiv bounding box', () => {
  assert.equal(inKyivArea({ latitude: 50.45, longitude: 30.52 }), true);
  assert.equal(inKyivArea({ latitude: 49.84, longitude: 24.03 }), false); // Львів
});
