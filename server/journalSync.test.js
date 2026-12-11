import test from 'node:test';
import assert from 'node:assert/strict';

import {
  forexPracticeSyncSchema,
  summarizeEntries,
} from './controllers/journal.controller.js';

const validTrade = {
  tradeId: 'practice-123',
  pair: 'EUR/USD',
  side: 'buy',
  units: 1000,
  entryPrice: 1.08,
  exitPrice: 1.09,
  openedAt: '2026-12-10T10:00:00.000Z',
  closedAt: '2026-12-10T11:00:00.000Z',
};

test('accepts a closed Forex practice trade for journal sync', () => {
  assert.equal(forexPracticeSyncSchema.safeParse({ trades: [validTrade] }).success, true);
});

test('rejects unsupported pairs, duplicate IDs, and trades closed before entry', () => {
  assert.equal(
    forexPracticeSyncSchema.safeParse({
      trades: [{ ...validTrade, pair: 'EUR/GBP' }],
    }).success,
    false
  );
  assert.equal(
    forexPracticeSyncSchema.safeParse({
      trades: [validTrade, validTrade],
    }).success,
    false
  );
  assert.equal(
    forexPracticeSyncSchema.safeParse({
      trades: [{ ...validTrade, closedAt: '2026-12-10T09:00:00.000Z' }],
    }).success,
    false
  );
});

test('keeps Forex P/L grouped by currency instead of adding it to INR totals', () => {
  const { summary, monthlyPerformance } = summarizeEntries([
    {
      currency: 'INR',
      netProfitLoss: 250,
      investmentAmount: 1000,
      sellingAmount: 1250,
      sellDate: new Date('2026-12-10T00:00:00.000Z'),
    },
    {
      currency: 'USD',
      netProfitLoss: 5,
      investmentAmount: 1000,
      sellingAmount: 1005,
      sellDate: new Date('2026-12-10T00:00:00.000Z'),
    },
  ]);

  assert.equal(summary.totalProfitLoss, 250);
  assert.deepEqual(summary.profitLossByCurrency, [
    { currency: 'INR', netProfitLoss: 250 },
    { currency: 'USD', netProfitLoss: 5 },
  ]);
  assert.equal(monthlyPerformance.length, 1);
  assert.equal(monthlyPerformance[0].netProfitLoss, 250);
});
