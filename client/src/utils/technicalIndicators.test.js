import test from 'node:test';
import assert from 'node:assert/strict';

import {
  calculateBollingerBands,
  calculateEMA,
  calculateMACD,
  calculateRSI,
  calculateSMA,
} from './technicalIndicators.js';

const makeBars = (closes) =>
  closes.map((close, index) => ({
    time: `2026-01-${String(index + 1).padStart(2, '0')}`,
    close,
  }));

test('calculates moving averages from real candle closes', () => {
  assert.deepEqual(
    calculateSMA(makeBars([10, 11, 12, 13]), 3),
    [
      { time: '2026-01-03', value: 11 },
      { time: '2026-01-04', value: 12 },
    ]
  );
});

test('calculates an EMA series from the candle closes', () => {
  assert.deepEqual(
    calculateEMA(makeBars([10, 12, 14]), 2),
    [
      { time: '2026-01-01', value: 10 },
      { time: '2026-01-02', value: 11.333333333333334 },
      { time: '2026-01-03', value: 13.11111111111111 },
    ]
  );
});

test('calculates rolling Bollinger bands and waits for a complete window', () => {
  const bars = makeBars([1, 2, 3]);
  assert.deepEqual(calculateBollingerBands(bars, 2), [
    { time: '2026-01-02', upper: 2.5, middle: 1.5, lower: 0.5 },
    { time: '2026-01-03', upper: 3.5, middle: 2.5, lower: 1.5 },
  ]);
  assert.deepEqual(calculateBollingerBands(bars, 4), []);
  assert.deepEqual(calculateBollingerBands(bars, 0), []);
});

test('returns a bounded RSI for consistently rising prices', () => {
  const rsi = calculateRSI(makeBars(Array.from({ length: 16 }, (_, index) => 100 + index)));
  assert.equal(rsi.length, 2);
  assert.equal(rsi[0].value, 100);
  assert.ok(rsi.every((point) => point.value >= 0 && point.value <= 100));
});

test('does not produce MACD until enough daily prices exist', () => {
  assert.deepEqual(calculateMACD(makeBars(Array.from({ length: 25 }, (_, index) => 100 + index))), []);
  assert.ok(calculateMACD(makeBars(Array.from({ length: 40 }, (_, index) => 100 + index))).length > 0);
});
