import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { createChart, CrosshairMode } from 'lightweight-charts';
import { ArrowLeft, LineChart as ChartIcon, Plus, Search, Star, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  addWatchlistItem,
  getStockSeries,
  getWatchlist,
  removeWatchlistItem,
  searchStocks,
} from '../api/market.api.js';
import { calculateMACD, calculateRSI, calculateSMA } from '../utils/technicalIndicators.js';
import './TradingCharts.css';

const periods = {
  '1D': 1,
  '1W': 5,
  '1M': 22,
  '3M': 66,
  '6M': 132,
  '1Y': 260,
};

const formatPrice = (value, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const formatVolume = (value) => {
  if (value == null) return '—';
  return new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
};

function TradingCharts() {
  const navigate = useNavigate();
  const chartContainer = useRef(null);
  const [exchange, setExchange] = useState('NSE');
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [selectedStock, setSelectedStock] = useState(null);
  const [series, setSeries] = useState(null);
  const [seriesLoading, setSeriesLoading] = useState(false);
  const [seriesError, setSeriesError] = useState('');
  const [watchlist, setWatchlist] = useState([]);
  const [watchlistLoading, setWatchlistLoading] = useState(true);
  const [watchlistError, setWatchlistError] = useState('');
  const [timeframe, setTimeframe] = useState('1M');
  const [indicators, setIndicators] = useState({ movingAverage: true, rsi: false, macd: false });

  useEffect(() => {
    let active = true;
    getWatchlist()
      .then((result) => {
        if (active) setWatchlist(result.items);
      })
      .catch((error) => {
        if (active) {
          setWatchlistError(error.response?.data?.message || 'Unable to load your watchlist.');
        }
      })
      .finally(() => {
        if (active) setWatchlistLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const trimmedQuery = query.trim();
    if (trimmedQuery.length < 2) {
      setSearchResults([]);
      setSearchError('');
      setSearching(false);
      return undefined;
    }

    const controller = new AbortController();
    setSearching(true);
    setSearchResults([]);
    const timer = window.setTimeout(async () => {
      setSearchError('');
      try {
        const result = await searchStocks(trimmedQuery, exchange, { signal: controller.signal });
        if (!controller.signal.aborted) setSearchResults(result.results);
      } catch (error) {
        if (!controller.signal.aborted) {
          setSearchError(error.response?.data?.message || 'Stock search is temporarily unavailable.');
          setSearchResults([]);
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, exchange]);

  useEffect(() => {
    if (!selectedStock) {
      setSeries(null);
      setSeriesError('');
      return undefined;
    }

    const controller = new AbortController();
    setSeriesLoading(true);
    setSeriesError('');
    setSeries(null);

    getStockSeries(selectedStock.symbol, selectedStock.exchange, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setSeries(result);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setSeriesError(error.response?.data?.message || 'Price history is unavailable for this stock.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setSeriesLoading(false);
      });

    return () => controller.abort();
  }, [selectedStock]);

  const allBars = series?.values || [];
  const visibleBars = useMemo(
    () => allBars.slice(-periods[timeframe]),
    [allBars, timeframe]
  );
  const visibleStart = visibleBars[0]?.time;
  const movingAverage = useMemo(
    () => calculateSMA(allBars).filter((point) => point.time >= visibleStart),
    [allBars, visibleStart]
  );
  const rsiData = useMemo(
    () => calculateRSI(allBars).filter((point) => point.time >= visibleStart),
    [allBars, visibleStart]
  );
  const macdData = useMemo(
    () => calculateMACD(allBars).filter((point) => point.time >= visibleStart),
    [allBars, visibleStart]
  );
  const volumeData = useMemo(
    () => visibleBars.filter((bar) => bar.volume != null),
    [visibleBars]
  );
  const isInWatchlist = selectedStock
    ? watchlist.some(
        (item) => item.symbol === selectedStock.symbol && item.micCode === selectedStock.micCode
      )
    : false;

  useEffect(() => {
    const container = chartContainer.current;
    if (!container || !visibleBars.length) return undefined;

    const chart = createChart(container, {
      width: container.clientWidth,
      height: 340,
      layout: { background: { color: '#0b1727' }, textColor: '#9aaabd', fontFamily: 'DM Sans, sans-serif' },
      grid: { vertLines: { color: '#1b2b40' }, horzLines: { color: '#1b2b40' } },
      rightPriceScale: { borderColor: '#2a3a50' },
      timeScale: { borderColor: '#2a3a50', timeVisible: false, rightOffset: 4 },
      crosshair: { mode: CrosshairMode.Normal },
      localization: {
        priceFormatter: (price) => formatPrice(price, series?.meta?.currency || 'INR'),
      },
    });

    const candles = chart.addCandlestickSeries({
      upColor: '#a3ff65',
      downColor: '#ff7272',
      borderUpColor: '#a3ff65',
      borderDownColor: '#ff7272',
      wickUpColor: '#a3ff65',
      wickDownColor: '#ff7272',
    });
    candles.setData(visibleBars.map(({ time, open, high, low, close }) => ({
      time, open, high, low, close,
    })));

    if (indicators.movingAverage && movingAverage.length) {
      const movingAverageSeries = chart.addLineSeries({
        color: '#72bbff',
        lineWidth: 2,
        title: 'SMA 20',
        lastValueVisible: false,
        priceLineVisible: false,
      });
      movingAverageSeries.setData(movingAverage);
    }

    chart.timeScale().fitContent();
    const resizeChart = () => {
      chart.applyOptions({ width: container.clientWidth });
    };
    const observer = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(resizeChart)
      : null;
    observer?.observe(container);
    if (!observer) window.addEventListener('resize', resizeChart);

    return () => {
      observer?.disconnect();
      if (!observer) window.removeEventListener('resize', resizeChart);
      chart.remove();
    };
  }, [visibleBars, movingAverage, indicators.movingAverage, series?.meta?.currency]);

  const selectStock = (stock) => {
    setSelectedStock(stock);
    setExchange(stock.exchange);
    setQuery('');
    setSearchResults([]);
  };

  const handleAddToWatchlist = async () => {
    if (!selectedStock) return;
    setWatchlistError('');
    try {
      const result = await addWatchlistItem({
        symbol: selectedStock.symbol,
        name: selectedStock.name,
        exchange: selectedStock.exchange,
        micCode: selectedStock.micCode,
        currency: selectedStock.currency || 'INR',
      });
      setWatchlist((current) => [result.item, ...current]);
    } catch (error) {
      setWatchlistError(error.response?.data?.message || 'Unable to update your watchlist.');
    }
  };

  const handleRemoveFromWatchlist = async (item) => {
    setWatchlistError('');
    try {
      await removeWatchlistItem(item);
      setWatchlist((current) =>
        current.filter((saved) => !(saved.symbol === item.symbol && saved.micCode === item.micCode))
      );
    } catch (error) {
      setWatchlistError(error.response?.data?.message || 'Unable to update your watchlist.');
    }
  };

  const toggleIndicator = (name) =>
    setIndicators((current) => ({ ...current, [name]: !current[name] }));

  return (
    <div className="charts-page">
      <header className="charts-header">
        <button className="charts-back" type="button" onClick={() => navigate('/')}>
          <ArrowLeft size={17} /> Dashboard
        </button>
        <div className="charts-brand"><ChartIcon size={22} /><span>Pip<span>Guard</span></span></div>
        <span className="charts-market-label">INDIAN EQUITIES</span>
      </header>

      <main className="charts-content">
        <section className="charts-intro">
          <span className="charts-eyebrow">MARKET STRUCTURE, NOT MARKET NOISE</span>
          <h1>Trading <span>Charts</span></h1>
          <p>Explore NSE and BSE daily price history with transparent end-of-day data.</p>
        </section>

        <section className="charts-workspace">
          <aside className="charts-sidebar">
            <div className="charts-search-heading">
              <h2>Find a stock</h2>
              <p>Search provider-listed Indian equities.</p>
            </div>
            <label className="charts-exchange">
              <span>Exchange</span>
              <select value={exchange} onChange={(event) => setExchange(event.target.value)}>
                <option value="NSE">NSE</option>
                <option value="BSE">BSE</option>
              </select>
            </label>
            <label className="charts-search">
              <Search size={17} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name or symbol"
                aria-label="Search NSE or BSE stocks"
              />
            </label>
            {searching && <p className="charts-muted">Searching Twelve Data…</p>}
            {searchError && <p className="charts-error" role="alert">{searchError}</p>}
            {query.trim().length > 0 && query.trim().length < 2 && (
              <p className="charts-muted">Enter at least 2 characters.</p>
            )}
            {searchResults.length > 0 && (
              <div className="charts-search-results">
                {searchResults.map((stock) => (
                  <button
                    type="button"
                    key={`${stock.micCode}-${stock.symbol}`}
                    onClick={() => selectStock(stock)}
                  >
                    <span><strong>{stock.symbol}</strong><small>{stock.name}</small></span>
                    <em>{stock.exchange}</em>
                  </button>
                ))}
              </div>
            )}
            {query.trim().length >= 2 && !searching && !searchError && searchResults.length === 0 && (
              <p className="charts-muted">No matching stocks were returned for this exchange.</p>
            )}

            <div className="charts-watchlist">
              <div className="charts-watchlist-heading"><h2><Star size={16} /> Watchlist</h2><span>{watchlist.length}</span></div>
              {watchlistError && <p className="charts-error" role="alert">{watchlistError}</p>}
              {watchlistLoading ? <p className="charts-muted">Loading watchlist…</p> : watchlist.length ? watchlist.map((item) => (
                <div className="charts-watchlist-item" key={`${item.micCode}-${item.symbol}`}>
                  <button type="button" onClick={() => selectStock(item)}>
                    <strong>{item.symbol}</strong><small>{item.name}</small>
                  </button>
                  <button
                    type="button"
                    className="charts-remove-watchlist"
                    aria-label={`Remove ${item.symbol} from watchlist`}
                    onClick={() => handleRemoveFromWatchlist(item)}
                  ><Trash2 size={15} /></button>
                </div>
              )) : <p className="charts-muted">Stocks you save will appear here.</p>}
            </div>
          </aside>

          <section className="charts-main">
            {!selectedStock ? (
              <div className="charts-empty">
                <ChartIcon size={42} />
                <h2>Choose an Indian stock</h2>
                <p>Search NSE or BSE instruments to load actual Twelve Data history.</p>
                <span>No sample prices are shown.</span>
              </div>
            ) : (
              <>
                <div className="charts-instrument">
                  <div className="charts-instrument-title">
                    <span className="charts-eyebrow">{selectedStock.exchange} · {selectedStock.symbol}</span>
                    <h2>{selectedStock.name}</h2>
                  </div>
                  <div className="charts-quote">
                    {series?.quote ? (
                      <>
                        <strong>{formatPrice(series.quote.lastClose, series.meta?.currency)}</strong>
                        <span className={series.quote.change >= 0 ? 'charts-positive' : 'charts-negative'}>
                          {series.quote.change >= 0 ? '+' : ''}{formatPrice(series.quote.change, series.meta?.currency)}
                          {' '}({series.quote.changePercent?.toFixed(2) ?? '—'}%)
                        </span>
                        <small>Last close · {series.quote.asOf}</small>
                      </>
                    ) : seriesLoading ? <span className="charts-muted">Loading verified prices…</span> : null}
                  </div>
                  <button
                    type="button"
                    className={`charts-watch-button ${isInWatchlist ? 'saved' : ''}`}
                    disabled={isInWatchlist || !series}
                    onClick={handleAddToWatchlist}
                  >
                    {isInWatchlist ? <Star size={16} fill="currentColor" /> : <Plus size={16} />}
                    {isInWatchlist ? 'In watchlist' : 'Add to watchlist'}
                  </button>
                </div>

                <div className="charts-data-notice">
                  <span className="charts-data-dot" />
                  <strong>End-of-day · delayed</strong>
                  <span>Provider: Twelve Data</span>
                  {series?.quote?.asOf && <span>Last bar: {series.quote.asOf}</span>}
                </div>

                {seriesError && <div className="charts-error-panel" role="alert">{seriesError}</div>}
                {seriesLoading && <div className="charts-loading">Loading provider data…</div>}
                {!seriesLoading && !seriesError && series && !allBars.length && (
                  <div className="charts-loading">No price history was returned for this instrument.</div>
                )}

                {!!allBars.length && (
                  <>
                    <div className="charts-controls">
                      <div className="charts-timeframes" aria-label="Chart range">
                        {Object.keys(periods).map((range) => (
                          <button
                            type="button"
                            key={range}
                            aria-pressed={timeframe === range}
                            className={timeframe === range ? 'active' : ''}
                            onClick={() => setTimeframe(range)}
                          >{range}</button>
                        ))}
                      </div>
                      <div className="charts-indicators" aria-label="Technical indicators">
                        <button
                          type="button"
                          aria-pressed={indicators.movingAverage}
                          className={indicators.movingAverage ? 'active' : ''}
                          onClick={() => toggleIndicator('movingAverage')}
                        >SMA 20</button>
                        <button
                          type="button"
                          aria-pressed={indicators.rsi}
                          className={indicators.rsi ? 'active' : ''}
                          onClick={() => toggleIndicator('rsi')}
                        >RSI 14</button>
                        <button
                          type="button"
                          aria-pressed={indicators.macd}
                          className={indicators.macd ? 'active' : ''}
                          onClick={() => toggleIndicator('macd')}
                        >MACD</button>
                      </div>
                    </div>

                    <div className="charts-panel">
                      <div className="charts-panel-heading"><h3>Daily candlesticks</h3><span>{visibleBars.length} bars</span></div>
                      {visibleBars.length ? (
                        <div className="charts-candle-container" ref={chartContainer} />
                      ) : <p className="charts-muted">No candles are available for this range.</p>}
                    </div>

                    <div className="charts-indicator-grid">
                      <div className="charts-panel">
                        <div className="charts-panel-heading"><h3>Volume</h3><span>{volumeData.length ? 'Shares traded' : 'Unavailable'}</span></div>
                        {volumeData.length ? (
                          <ResponsiveContainer width="100%" height={150}>
                            <BarChart data={volumeData} margin={{ top: 5, right: 12, bottom: 0, left: 0 }}>
                              <CartesianGrid stroke="#1b2b40" vertical={false} />
                              <XAxis dataKey="time" tickFormatter={(value) => value.slice(5)} stroke="#8190a4" tickLine={false} axisLine={false} />
                              <YAxis tickFormatter={formatVolume} stroke="#8190a4" tickLine={false} axisLine={false} width={58} />
                              <Tooltip
                                formatter={(value) => [formatVolume(value), 'Volume']}
                                labelFormatter={(value) => `Date: ${value}`}
                                contentStyle={{ background: '#101b2c', border: '1px solid #26364b', borderRadius: 8 }}
                              />
                              <Bar dataKey="volume" fill="#6cae55" />
                            </BarChart>
                          </ResponsiveContainer>
                        ) : <p className="charts-muted charts-indicator-empty">This instrument has no reported volume in the provider response.</p>}
                      </div>

                      {indicators.rsi && (
                        <div className="charts-panel">
                          <div className="charts-panel-heading"><h3>RSI (14)</h3><span>Daily momentum</span></div>
                          {rsiData.length ? (
                            <ResponsiveContainer width="100%" height={150}>
                              <LineChart data={rsiData}>
                                <CartesianGrid stroke="#1b2b40" strokeDasharray="3 3" />
                                <XAxis dataKey="time" tickFormatter={(value) => value.slice(5)} stroke="#8190a4" tickLine={false} axisLine={false} />
                                <YAxis domain={[0, 100]} stroke="#8190a4" tickLine={false} axisLine={false} width={35} />
                                <Tooltip contentStyle={{ background: '#101b2c', border: '1px solid #26364b', borderRadius: 8 }} />
                                <ReferenceLine y={70} stroke="#ff7272" strokeDasharray="4 4" />
                                <ReferenceLine y={30} stroke="#a3ff65" strokeDasharray="4 4" />
                                <Line type="monotone" dataKey="value" name="RSI" stroke="#c49bff" dot={false} strokeWidth={2} />
                              </LineChart>
                            </ResponsiveContainer>
                          ) : <p className="charts-muted charts-indicator-empty">At least 15 daily closes are needed for RSI.</p>}
                        </div>
                      )}

                      {indicators.macd && (
                        <div className="charts-panel">
                          <div className="charts-panel-heading"><h3>MACD (12, 26, 9)</h3><span>Daily trend momentum</span></div>
                          {macdData.length ? (
                            <ResponsiveContainer width="100%" height={150}>
                              <ComposedChart data={macdData}>
                                <CartesianGrid stroke="#1b2b40" strokeDasharray="3 3" />
                                <XAxis dataKey="time" tickFormatter={(value) => value.slice(5)} stroke="#8190a4" tickLine={false} axisLine={false} />
                                <YAxis stroke="#8190a4" tickLine={false} axisLine={false} width={48} />
                                <Tooltip contentStyle={{ background: '#101b2c', border: '1px solid #26364b', borderRadius: 8 }} />
                                <ReferenceLine y={0} stroke="#627187" />
                                <Bar dataKey="histogram" name="Histogram">
                                  {macdData.map((item) => (
                                    <Cell key={item.time} fill={item.histogram >= 0 ? '#a3ff65' : '#ff7272'} />
                                  ))}
                                </Bar>
                                <Line type="monotone" dataKey="macd" name="MACD" stroke="#72bbff" dot={false} strokeWidth={2} />
                                <Line type="monotone" dataKey="signal" name="Signal" stroke="#c49bff" dot={false} strokeWidth={2} />
                              </ComposedChart>
                            </ResponsiveContainer>
                          ) : <p className="charts-muted charts-indicator-empty">At least 26 daily closes are needed for MACD.</p>}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </>
            )}
          </section>
        </section>
        <p className="charts-disclaimer">
          Market data is provided for education and risk-awareness purposes, not investment advice.
          NSE and BSE history is labeled end-of-day; no live prices are implied.
        </p>
      </main>
    </div>
  );
}

export default TradingCharts;
