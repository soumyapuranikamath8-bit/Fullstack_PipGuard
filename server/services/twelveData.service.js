const API_BASE_URL = 'https://api.twelvedata.com';
const EXCHANGES = {
  NSE: 'XNSE',
  BSE: 'XBOM',
};
export const FOREX_PAIRS = ['EUR/USD', 'GBP/USD', 'USD/JPY', 'USD/INR', 'AUD/USD', 'USD/CAD'];
export const FOREX_INTERVALS = ['1min', '5min', '15min', '30min', '1h', '4h', '1day', '1week'];

const cache = new Map();

export class MarketDataError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const classifyProviderError = (status, payload) => {
  const providerCode = Number(payload?.code);
  const message = String(payload?.message || '').toLowerCase();

  if (
    status === 401 ||
    status === 403 ||
    providerCode === 401 ||
    providerCode === 403 ||
    /invalid api.?key|unauthorized|authentication/.test(message)
  ) {
    return new MarketDataError(
      502,
      'PROVIDER_ACCESS_DENIED',
      'Twelve Data rejected the API key or denied access. Check the key and account permissions in server/.env.'
    );
  }

  if (status === 429 || providerCode === 429 || providerCode === 4290) {
    return new MarketDataError(
      429,
      'PROVIDER_RATE_LIMIT',
      'The Twelve Data request limit has been reached. Please try again shortly.'
    );
  }

  if (
    status === 404 ||
    providerCode === 404 ||
    ([400, 422].includes(status) || [400, 422].includes(providerCode)) &&
      /symbol|instrument|pair/.test(message)
  ) {
    return new MarketDataError(
      422,
      'UNAVAILABLE_SYMBOL',
      'Twelve Data does not have data for this Forex pair. Check provider symbol availability and account access.'
    );
  }

  return null;
};

const readCache = (key) => {
  const cached = cache.get(key);
  if (!cached) return null;

  if (cached.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }

  return cached.value;
};

const writeCache = (key, value, ttlMs) => {
  if (cache.size >= 100) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }

  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
};

const getApiKey = () => {
  const apiKey = process.env.TWELVE_DATA_API_KEY?.trim();
  if (!apiKey) {
    throw new MarketDataError(
      503,
      'MARKET_DATA_NOT_CONFIGURED',
      'Market data is not configured. Add a licensed Twelve Data API key to the server environment.'
    );
  }
  return apiKey;
};

const requestTwelveData = async (endpoint, params, apiKey, options = {}) => {
  const url = new URL(endpoint, API_BASE_URL);
  if (!options.body) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(url, {
      method: options.method || 'GET',
      headers: {
        ...options.headers,
        Authorization: `apikey ${apiKey}`,
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    let payload;

    try {
      payload = await response.json();
    } catch {
      throw new MarketDataError(502, 'INVALID_PROVIDER_RESPONSE', 'Market data provider returned an unreadable response.');
    }

    if (!payload || typeof payload !== 'object') {
      throw new MarketDataError(502, 'INVALID_PROVIDER_RESPONSE', 'Market data provider returned an invalid response.');
    }

    if (!response.ok || payload.status === 'error') {
      throw classifyProviderError(response.status, payload) || new MarketDataError(
        502,
        'PROVIDER_REQUEST_FAILED',
        'Market data is temporarily unavailable for this request.'
      );
    }

    return payload;
  } catch (error) {
    if (error instanceof MarketDataError) throw error;

    if (error.name === 'AbortError') {
      throw new MarketDataError(504, 'PROVIDER_TIMEOUT', 'The market-data provider timed out. Please try again.');
    }

    console.error('Twelve Data request failed:', error.name);
    throw new MarketDataError(502, 'PROVIDER_UNAVAILABLE', 'Unable to reach the market-data provider.');
  } finally {
    clearTimeout(timeout);
  }
};

export const micCodeForExchange = (exchange) => EXCHANGES[exchange] || null;

export const searchIndianStocks = async (query, exchange) => {
  const apiKey = getApiKey();
  const micCode = micCodeForExchange(exchange);
  if (!micCode) {
    throw new MarketDataError(400, 'INVALID_EXCHANGE', 'Choose NSE or BSE.');
  }

  const cacheKey = `search:${micCode}:${query.toLowerCase()}`;
  const cached = readCache(cacheKey);
  if (cached) return cached;

  const payload = await requestTwelveData(
    '/symbol_search',
    {
      symbol: query,
      mic_code: micCode,
      outputsize: 20,
    },
    apiKey
  );

  const results = Array.isArray(payload.data)
    ? payload.data
        .filter((item) => item.mic_code === micCode && item.country === 'India')
        .map((item) => ({
          symbol: item.symbol,
          name: item.instrument_name,
          exchange,
          micCode,
          currency: item.currency || 'INR',
          type: item.instrument_type || item.type || 'Equity',
        }))
        .filter((item) => item.symbol && item.name)
    : [];

  writeCache(cacheKey, results, 5 * 60 * 1000);
  return results;
};

const normalizeCandle = (item) => {
  const candle = {
    time: item.datetime,
    open: Number(item.open),
    high: Number(item.high),
    low: Number(item.low),
    close: Number(item.close),
    volume: item.volume == null || item.volume === '' ? null : Number(item.volume),
  };
  const prices = [candle.open, candle.high, candle.low, candle.close];

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(candle.time) ||
    prices.some((price) => !Number.isFinite(price) || price <= 0) ||
    candle.high < Math.max(candle.open, candle.close) ||
    candle.low > Math.min(candle.open, candle.close) ||
    candle.high < candle.low
  ) {
    return null;
  }

  if (candle.volume != null && (!Number.isFinite(candle.volume) || candle.volume < 0)) {
    candle.volume = null;
  }

  return candle;
};

export const getIndianStockSeries = async (symbol, exchange) => {
  const apiKey = getApiKey();
  const micCode = micCodeForExchange(exchange);
  if (!micCode) {
    throw new MarketDataError(400, 'INVALID_EXCHANGE', 'Choose NSE or BSE.');
  }

  const cacheKey = `series:${micCode}:${symbol}`;
  const cached = readCache(cacheKey);
  if (cached) return cached;

  const payload = await requestTwelveData(
    '/time_series',
    {
      symbol,
      mic_code: micCode,
      interval: '1day',
      outputsize: 300,
      order: 'asc',
      timezone: 'Exchange',
    },
    apiKey
  );

  const values = Array.isArray(payload.values)
    ? payload.values.map(normalizeCandle).filter(Boolean)
    : [];
  values.sort((first, second) => first.time.localeCompare(second.time));
  const latest = values.at(-1);
  const previous = values.at(-2);
  const referencePrice = previous?.close ?? latest?.open ?? null;
  const change = latest && referencePrice != null ? latest.close - referencePrice : null;

  const result = {
    meta: {
      symbol: payload.meta?.symbol || symbol,
      exchange: payload.meta?.exchange || exchange,
      micCode: payload.meta?.mic_code || micCode,
      currency: payload.meta?.currency || 'INR',
      exchangeTimezone: payload.meta?.exchange_timezone || 'Asia/Kolkata',
      instrumentType: payload.meta?.type || 'Equity',
    },
    values,
    quote: latest
      ? {
          lastClose: latest.close,
          change,
          changePercent: referencePrice
            ? Math.round((change / referencePrice) * 10000) / 100
            : null,
          asOf: latest.time,
        }
      : null,
    dataStatus: 'eod',
    source: 'Twelve Data',
  };

  writeCache(cacheKey, result, 5 * 60 * 1000);
  return result;
};

const isForexPair = (pair) => FOREX_PAIRS.includes(pair);

const parseProviderTime = (value) => {
  if (Number.isFinite(Number(value)) && Number(value) > 0) return Number(value);
  if (typeof value !== 'string') return null;

  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T00:00:00Z`
    : `${value.replace(' ', 'T')}Z`;
  const milliseconds = Date.parse(normalized);
  return Number.isFinite(milliseconds) ? Math.floor(milliseconds / 1000) : null;
};

export const normalizeForexCandle = (item) => {
  if (!item || typeof item !== 'object') return null;
  const time = parseProviderTime(item.datetime);
  const candle = {
    time,
    open: Number(item.open),
    high: Number(item.high),
    low: Number(item.low),
    close: Number(item.close),
    volume: item.volume == null || item.volume === '' ? null : Number(item.volume),
  };
  const prices = [candle.open, candle.high, candle.low, candle.close];

  if (
    time == null ||
    prices.some((price) => !Number.isFinite(price) || price <= 0) ||
    candle.high < Math.max(candle.open, candle.close) ||
    candle.low > Math.min(candle.open, candle.close) ||
    candle.high < candle.low
  ) {
    return null;
  }

  if (candle.volume != null && (!Number.isFinite(candle.volume) || candle.volume < 0)) {
    candle.volume = null;
  }

  return candle;
};

export const normalizeForexQuote = (payload, pair) => {
  if (!payload || typeof payload !== 'object') return null;

  const price = Number(payload.close ?? payload.price);
  if (!Number.isFinite(price) || price <= 0) return null;

  const previousClose = Number(payload.previous_close);
  const providerChange = Number(payload.change);
  const change = Number.isFinite(providerChange)
    ? providerChange
    : Number.isFinite(previousClose) && previousClose > 0
      ? price - previousClose
      : null;
  const providerPercent = Number(payload.percent_change);
  const changePercent = Number.isFinite(providerPercent)
    ? providerPercent
    : Number.isFinite(change) && Number.isFinite(previousClose) && previousClose > 0
      ? (change / previousClose) * 100
      : null;
  const optionalPrice = (value) => {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? number : null;
  };

  return {
    pair,
    price,
    change,
    changePercent,
    bid: optionalPrice(payload.bid),
    ask: optionalPrice(payload.ask),
    asOf: parseProviderTime(payload.last_quote_at ?? payload.timestamp ?? payload.datetime),
  };
};

const getForexDataStatus = () => {
  const value = (process.env.TWELVE_DATA_FX_DATA_STATUS || 'delayed').trim().toLowerCase();
  if (value !== 'live' && value !== 'delayed') {
    throw new MarketDataError(
      503,
      'INVALID_FX_DATA_STATUS',
      'Set TWELVE_DATA_FX_DATA_STATUS to either live or delayed.'
    );
  }
  return value;
};

const getForexQuote = async (pair, apiKey) => {
  const cacheKey = `forex-quote:${pair}`;
  const cached = readCache(cacheKey);
  if (cached) return cached;

  const payload = await requestTwelveData(
    '/quote',
    { symbol: pair, interval: '1day', timezone: 'UTC' },
    apiKey
  );
  const quote = normalizeForexQuote(payload, pair);
  if (!quote) {
    throw new MarketDataError(502, 'INVALID_PROVIDER_RESPONSE', 'The market-data provider returned no valid Forex quote.');
  }

  writeCache(cacheKey, quote, 30 * 1000);
  return quote;
};

export const getForexSeries = async (pair, interval) => {
  if (!isForexPair(pair)) {
    throw new MarketDataError(400, 'INVALID_FOREX_PAIR', 'Choose one of the supported Forex pairs.');
  }
  if (!FOREX_INTERVALS.includes(interval)) {
    throw new MarketDataError(400, 'INVALID_FOREX_INTERVAL', 'Choose a supported Forex chart interval.');
  }

  const apiKey = getApiKey();
  const cacheKey = `forex-series:${pair}:${interval}`;
  const cached = readCache(cacheKey);
  if (cached) return cached;

  const [payload, quote] = await Promise.all([
    requestTwelveData(
      '/time_series',
      {
        symbol: pair,
        interval,
        outputsize: 500,
        order: 'asc',
        timezone: 'UTC',
      },
      apiKey
    ),
    getForexQuote(pair, apiKey),
  ]);
  const values = Array.isArray(payload.values)
    ? payload.values.map(normalizeForexCandle).filter(Boolean)
    : [];
  values.sort((first, second) => first.time - second.time);
  const result = {
    meta: {
      symbol: payload.meta?.symbol || pair,
      baseCurrency: pair.split('/')[0],
      quoteCurrency: pair.split('/')[1],
      interval,
    },
    values,
    quote,
    dataStatus: getForexDataStatus(),
    source: 'Twelve Data',
  };

  writeCache(cacheKey, result, 30 * 1000);
  return result;
};

export const getForexQuotes = async (pairs) => {
  const uniquePairs = [...new Set(pairs)];
  if (uniquePairs.some((pair) => !isForexPair(pair))) {
    throw new MarketDataError(400, 'INVALID_FOREX_PAIR', 'Choose one of the supported Forex pairs.');
  }
  if (!uniquePairs.length) {
    return { quotes: [], dataStatus: getForexDataStatus(), source: 'Twelve Data' };
  }

  const apiKey = getApiKey();
  const cachedQuotes = new Map();
  const missingPairs = [];
  uniquePairs.forEach((pair) => {
    const cached = readCache(`forex-quote:${pair}`);
    if (cached) cachedQuotes.set(pair, cached);
    else missingPairs.push(pair);
  });

  if (missingPairs.length) {
    const requests = Object.fromEntries(missingPairs.map((pair, index) => {
      const requestUrl = new URL('/quote', API_BASE_URL);
      requestUrl.searchParams.set('symbol', pair);
      requestUrl.searchParams.set('interval', '1day');
      requestUrl.searchParams.set('timezone', 'UTC');
      return [`quote_${index}`, { url: `${requestUrl.pathname}${requestUrl.search}` }];
    }));
    const payload = await requestTwelveData(
      '/batch',
      {},
      apiKey,
      {
        method: 'POST',
        headers: {
          Authorization: `apikey ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: requests,
      }
    );

    const pairErrors = new Map();
    missingPairs.forEach((pair, index) => {
      const response = payload.data?.[`quote_${index}`];
      const providerPayload = response?.response || response;
      const providerError = classifyProviderError(200, providerPayload);
      if (providerError?.code === 'PROVIDER_RATE_LIMIT' || providerError?.code === 'PROVIDER_ACCESS_DENIED') {
        throw providerError;
      }
      const quote = response?.status === 'success' && response.response?.status !== 'error'
        ? normalizeForexQuote(response.response, pair)
        : null;
      if (quote) {
        writeCache(`forex-quote:${pair}`, quote, 30 * 1000);
        cachedQuotes.set(pair, quote);
      } else {
        pairErrors.set(
          pair,
          providerError?.code === 'UNAVAILABLE_SYMBOL'
            ? providerError.message
            : 'Twelve Data could not return a valid quote for this pair.'
        );
      }
    });

    return {
      quotes: uniquePairs.map((pair) => ({
        pair,
        quote: cachedQuotes.get(pair) || null,
        priceError: cachedQuotes.has(pair) ? null : pairErrors.get(pair) || 'Price is currently unavailable from the provider.',
      })),
      dataStatus: getForexDataStatus(),
      source: 'Twelve Data',
    };
  }

  return {
    quotes: uniquePairs.map((pair) => ({
      pair,
      quote: cachedQuotes.get(pair) || null,
      priceError: cachedQuotes.has(pair) ? null : 'Price is currently unavailable from the provider.',
    })),
    dataStatus: getForexDataStatus(),
    source: 'Twelve Data',
  };
};
