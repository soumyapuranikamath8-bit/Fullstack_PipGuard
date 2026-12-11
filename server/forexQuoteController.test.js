import assert from 'node:assert/strict';
import test from 'node:test';

import { getForexPairQuotes } from './controllers/forex.controller.js';

const createResponse = () => ({
  statusCode: 200,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test('rejects unsupported pairs before contacting the market-data provider', async () => {
  const response = createResponse();
  await getForexPairQuotes({ query: { pairs: 'EUR/USD,FAKE/PAIR' } }, response);

  assert.equal(response.statusCode, 400);
  assert.equal(response.body.success, false);
});

test('returns provider quotes for valid pairs and removes duplicate symbols', async () => {
  const previousApiKey = process.env.TWELVE_DATA_API_KEY;
  const originalFetch = globalThis.fetch;
  process.env.TWELVE_DATA_API_KEY = 'test-key';
  globalThis.fetch = async (url, options) => {
    assert.equal(new URL(url).searchParams.has('apikey'), false);
    assert.equal(options.headers.Authorization, 'apikey test-key');
    return {
      ok: true,
      json: async () => ({
        data: {
          quote_0: {
            status: 'success',
            response: {
              close: '1.085',
              change: '0.005',
              percent_change: '0.46',
              last_quote_at: 1773580200,
            },
          },
        },
      }),
    };
  };

  try {
    const response = createResponse();
    await getForexPairQuotes({ query: { pairs: 'EUR/USD,EUR/USD' } }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.quotes.length, 1);
    assert.equal(response.body.quotes[0].quote.price, 1.085);
  } finally {
    globalThis.fetch = originalFetch;
    if (previousApiKey === undefined) delete process.env.TWELVE_DATA_API_KEY;
    else process.env.TWELVE_DATA_API_KEY = previousApiKey;
  }
});
