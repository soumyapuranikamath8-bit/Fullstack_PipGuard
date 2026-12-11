import test from 'node:test';
import assert from 'node:assert/strict';

import {
  FOREX_INTERVALS,
  FOREX_PAIRS,
  getForexSeries,
  normalizeForexCandle,
  normalizeForexQuote,
} from './services/twelveData.service.js';

test('exposes only the requested Forex pairs and chart intervals', () => {
  assert.deepEqual(FOREX_PAIRS, ['EUR/USD', 'GBP/USD', 'USD/JPY', 'USD/INR', 'AUD/USD', 'USD/CAD']);
  assert.deepEqual(FOREX_INTERVALS, ['1min', '5min', '15min', '30min', '1h', '4h', '1day', '1week']);
});

test('normalizes valid provider candles to UTC timestamps and drops invalid data', () => {
  assert.deepEqual(
    normalizeForexCandle({
      datetime: '2026-03-15 12:30:00',
      open: '1.0800',
      high: '1.0900',
      low: '1.0700',
      close: '1.0850',
    }),
    {
      time: Math.floor(Date.UTC(2026, 2, 15, 12, 30) / 1000),
      open: 1.08,
      high: 1.09,
      low: 1.07,
      close: 1.085,
      volume: null,
    }
  );
  assert.equal(
    normalizeForexCandle({
      datetime: '2026-03-15 12:30:00',
      open: '1.08',
      high: '1.07',
      low: '1.06',
      close: '1.085',
    }),
    null
  );
});

test('normalizes provider quote and optional bid/ask without inventing fields', () => {
  assert.deepEqual(
    normalizeForexQuote({
      close: '1.085',
      change: '0.005',
      percent_change: '0.46',
      bid: '1.0849',
      ask: '1.0851',
      last_quote_at: 1773580200,
    }, 'EUR/USD'),
    {
      pair: 'EUR/USD',
      price: 1.085,
      change: 0.005,
      changePercent: 0.46,
      bid: 1.0849,
      ask: 1.0851,
      asOf: 1773580200,
    }
  );
  assert.equal(normalizeForexQuote({ close: '0', bid: '1.0' }, 'EUR/USD'), null);
});

test('fetches quote and candle data through the authenticated server provider client', async () => {
  const previousApiKey = process.env.TWELVE_DATA_API_KEY;
  const previousDataStatus = process.env.TWELVE_DATA_FX_DATA_STATUS;
  const originalFetch = globalThis.fetch;
  const requests = [];
  process.env.TWELVE_DATA_API_KEY = 'test-key';
  process.env.TWELVE_DATA_FX_DATA_STATUS = 'delayed';
  globalThis.fetch = async (url, options) => {
    const requestUrl = new URL(url);
    requests.push({ requestUrl, options });

    return {
      ok: true,
      status: 200,
      json: async () => requestUrl.pathname === '/quote'
        ? {
            close: '1.085',
            change: '0.005',
            percent_change: '0.46',
            last_quote_at: 1773580200,
          }
        : {
            meta: { symbol: 'EUR/USD' },
            values: [{
              datetime: '2026-03-15 12:30:00',
              open: '1.0800',
              high: '1.0900',
              low: '1.0700',
              close: '1.0850',
            }],
          },
    };
  };

  try {
    const series = await getForexSeries('EUR/USD', '15min');

    assert.equal(series.quote.price, 1.085);
    assert.equal(series.values.length, 1);
    assert.equal(series.dataStatus, 'delayed');
    assert.equal(requests.length, 2);
    for (const request of requests) {
      assert.equal(request.requestUrl.searchParams.has('apikey'), false);
      assert.equal(request.options.headers.Authorization, 'apikey test-key');
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (previousApiKey === undefined) delete process.env.TWELVE_DATA_API_KEY;
    else process.env.TWELVE_DATA_API_KEY = previousApiKey;
    if (previousDataStatus === undefined) delete process.env.TWELVE_DATA_FX_DATA_STATUS;
    else process.env.TWELVE_DATA_FX_DATA_STATUS = previousDataStatus;
  }
});

test('reports invalid keys, rate limits, and unavailable symbols without exposing credentials', async () => {
  const previousApiKey = process.env.TWELVE_DATA_API_KEY;
  const originalFetch = globalThis.fetch;
  process.env.TWELVE_DATA_API_KEY = 'test-key';

  const failures = [
    { pair: 'EUR/USD', status: 401, body: { code: 401, message: 'Invalid API key' }, expected: 'PROVIDER_ACCESS_DENIED' },
    { pair: 'GBP/USD', status: 429, body: { code: 4290, message: 'Rate limit reached' }, expected: 'PROVIDER_RATE_LIMIT' },
    { pair: 'USD/JPY', status: 400, body: { code: 400, message: 'Invalid symbol' }, expected: 'UNAVAILABLE_SYMBOL' },
  ];

  try {
    for (const failure of failures) {
      globalThis.fetch = async (url, options) => {
        assert.equal(new URL(url).searchParams.has('apikey'), false);
        assert.equal(options.headers.Authorization, 'apikey test-key');
        return {
          ok: false,
          status: failure.status,
          json: async () => failure.body,
        };
      };

      await assert.rejects(
        getForexSeries(failure.pair, '1min'),
        (error) => error.code === failure.expected
      );
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (previousApiKey === undefined) delete process.env.TWELVE_DATA_API_KEY;
    else process.env.TWELVE_DATA_API_KEY = previousApiKey;
  }
});

test('requires a configured server API key before making provider requests', async () => {
  const previousApiKey = process.env.TWELVE_DATA_API_KEY;
  const originalFetch = globalThis.fetch;
  let providerCalled = false;
  delete process.env.TWELVE_DATA_API_KEY;
  globalThis.fetch = async () => {
    providerCalled = true;
    throw new Error('Provider should not be called without an API key.');
  };

  try {
    await assert.rejects(
      getForexSeries('AUD/USD', '1min'),
      (error) => error.status === 503 && error.code === 'MARKET_DATA_NOT_CONFIGURED'
    );
    assert.equal(providerCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
    if (previousApiKey === undefined) delete process.env.TWELVE_DATA_API_KEY;
    else process.env.TWELVE_DATA_API_KEY = previousApiKey;
  }
});
