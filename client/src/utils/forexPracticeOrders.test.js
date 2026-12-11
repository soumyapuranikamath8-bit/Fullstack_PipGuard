import assert from 'node:assert/strict';
import test from 'node:test';

import { getBracketExit, validateBracketOrder } from './forexPracticeOrders.js';

test('validates bracket levels on the correct side of the entry', () => {
  assert.equal(validateBracketOrder({
    side: 'buy',
    entryPrice: 1.1,
    stopLoss: 1.09,
    takeProfit: 1.12,
  }), '');
  assert.equal(validateBracketOrder({
    side: 'sell',
    entryPrice: 1.1,
    stopLoss: 1.11,
    takeProfit: 1.08,
  }), '');
  assert.match(validateBracketOrder({
    side: 'buy',
    entryPrice: 1.1,
    stopLoss: 1.11,
    takeProfit: 1.08,
  }), /For a Buy/);
});

test('returns the simulated stop-loss or take-profit fill when crossed', () => {
  const buyTrade = { side: 'buy', stopLoss: 1.09, takeProfit: 1.12 };
  const sellTrade = { side: 'sell', stopLoss: 1.11, takeProfit: 1.08 };

  assert.deepEqual(getBracketExit(buyTrade, 1.085), { price: 1.09, reason: 'Stop loss' });
  assert.deepEqual(getBracketExit(buyTrade, 1.125), { price: 1.12, reason: 'Take profit' });
  assert.deepEqual(getBracketExit(sellTrade, 1.115), { price: 1.11, reason: 'Stop loss' });
  assert.deepEqual(getBracketExit(sellTrade, 1.075), { price: 1.08, reason: 'Take profit' });
  assert.equal(getBracketExit(buyTrade, 1.1), null);
});

test('legacy positions without bracket levels are not auto-closed', () => {
  assert.equal(getBracketExit({ side: 'buy' }, 1.2), null);
});
