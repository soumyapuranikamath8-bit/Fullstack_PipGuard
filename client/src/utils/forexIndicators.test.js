import test from 'node:test';
import assert from 'node:assert/strict';

import { findSupportResistance } from './forexIndicators.js';

test('finds nearby support and resistance from actual candle pivots', () => {
  const bars = [
    { low: 9, high: 11 },
    { low: 8.5, high: 11.5 },
    { low: 8, high: 12 },
    { low: 8.6, high: 11.4 },
    { low: 9, high: 11 },
    { low: 9.5, high: 10.5 },
    { low: 9, high: 11 },
    { low: 9.5, high: 10.5 },
    { low: 9, high: 11 },
  ];

  assert.deepEqual(findSupportResistance(bars, 10), {
    support: [{ price: 8 }],
    resistance: [{ price: 12 }],
  });
});

test('returns no levels for insufficient or invalid price data', () => {
  assert.deepEqual(findSupportResistance([], 10), { support: [], resistance: [] });
  assert.deepEqual(findSupportResistance([{ low: 1, high: 2 }], NaN), {
    support: [],
    resistance: [],
  });
});
