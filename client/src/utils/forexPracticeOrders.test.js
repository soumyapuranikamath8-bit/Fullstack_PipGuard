import assert from 'node:assert/strict';
import test from 'node:test';

import {
  calculatePracticeAccount,
  convertForexPnlToUsd,
  getBracketExit,
  validateBracketOrder,
} from './forexPracticeOrders.js';

test('converts Forex P/L into USD using the quote rate when required', () => {
  assert.equal(convertForexPnlToUsd(25, 'EUR/USD', 1.1), 25);
  assert.equal(convertForexPnlToUsd(1500, 'USD/JPY', 150), 10);
  assert.equal(convertForexPnlToUsd(-1, 'USD/INR', 80), -1 / 80);
  assert.equal(convertForexPnlToUsd(10, 'EUR/GBP', 0.85), null);
});

test('calculates virtual balance and equity from realized and open positions', () => {
  const account = calculatePracticeAccount(
    {
      closed: [{ pair: 'EUR/USD', realizedPnl: 125, exitPrice: 1.1 }],
      open: [{ pair: 'USD/JPY', side: 'buy', entryPrice: 150, units: 1000 }],
    },
    { 'USD/JPY': 151 }
  );

  assert.equal(account.balanceUsd, 10125);
  assert.equal(account.unrealizedPnlUsd, 1000 / 151);
  assert.equal(account.equityUsd, 10125 + 1000 / 151);
});

test('keeps equity unavailable until every open position has a provider quote', () => {
  const account = calculatePracticeAccount(
    {
      closed: [{ pair: 'EUR/USD', realizedPnl: 50, exitPrice: 1.1 }],
      open: [{ pair: 'USD/JPY', side: 'sell', entryPrice: 150, units: 1000 }],
    },
    {}
  );

  assert.equal(account.balanceUsd, 10050);
  assert.equal(account.unrealizedPnlUsd, null);
  assert.equal(account.equityUsd, null);
});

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
