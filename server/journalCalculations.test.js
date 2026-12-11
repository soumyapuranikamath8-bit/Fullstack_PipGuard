import test from 'node:test';
import assert from 'node:assert/strict';

import { calculateTrade } from './services/journalCalculations.js';

test('calculates investment, gross and net results with charges', () => {
  assert.deepEqual(
    calculateTrade({ buyPrice: 100, sellPrice: 112.5, quantity: 4, charges: 8 }),
    {
      investmentAmount: 400,
      sellingAmount: 450,
      grossProfitLoss: 50,
      netProfitLoss: 42,
      profitLossPercent: 10.5,
    }
  );
});

test('calculates a losing trade and a zero-charge trade', () => {
  assert.deepEqual(
    calculateTrade({ buyPrice: 200, sellPrice: 180, quantity: 2, charges: 0 }),
    {
      investmentAmount: 400,
      sellingAmount: 360,
      grossProfitLoss: -40,
      netProfitLoss: -40,
      profitLossPercent: -10,
    }
  );
});

test('calculates Forex sell-side practice profit with reversed price movement', () => {
  assert.deepEqual(
    calculateTrade({
      buyPrice: 1.1,
      sellPrice: 1.09,
      quantity: 1000,
      charges: 0,
      assetClass: 'Forex',
      side: 'sell',
    }),
    {
      investmentAmount: 1100,
      sellingAmount: 1090,
      grossProfitLoss: 10,
      netProfitLoss: 10,
      profitLossPercent: 0.91,
    }
  );
});
