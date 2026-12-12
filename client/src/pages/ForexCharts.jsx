import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  CandlestickChart,
  Check,
  Eraser,
  Globe2,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import ForexChartCanvas from '../components/ForexChartCanvas.jsx';
import {
  addForexWatchlistItem,
  getForexQuotes,
  getForexSeries,
  getForexWatchlist,
  getForexWatchlistQuotes,
  removeForexWatchlistItem,
} from '../api/forex.api.js';
import { syncForexPracticeTrades } from '../api/journal.api.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  calculateBollingerBands,
  calculateEMA,
  calculateMACD,
  calculateRSI,
} from '../utils/technicalIndicators.js';
import { findSupportResistance } from '../utils/forexIndicators.js';
import {
  calculatePracticeAccount,
  INITIAL_PRACTICE_BALANCE_USD,
  getBracketExit,
  validateBracketOrder,
} from '../utils/forexPracticeOrders.js';
import './ForexCharts.css';

const pairs = [
  { pair: 'EUR/USD', name: 'Euro / US Dollar' },
  { pair: 'GBP/USD', name: 'British Pound / US Dollar' },
  { pair: 'USD/JPY', name: 'US Dollar / Japanese Yen' },
  { pair: 'USD/INR', name: 'US Dollar / Indian Rupee' },
  { pair: 'AUD/USD', name: 'Australian Dollar / US Dollar' },
  { pair: 'USD/CAD', name: 'US Dollar / Canadian Dollar' },
];
const intervals = [
  { value: '1min', label: '1m' },
  { value: '5min', label: '5m' },
  { value: '15min', label: '15m' },
  { value: '30min', label: '30m' },
  { value: '1h', label: '1h' },
  { value: '4h', label: '4h' },
  { value: '1day', label: '1D' },
  { value: '1week', label: '1W' },
];
const chartTypes = [
  { value: 'candles', label: 'Candles' },
  { value: 'line', label: 'Line' },
  { value: 'area', label: 'Area' },
];
const emptyDemo = { open: [], closed: [] };

const formatPrice = (value, currency) => {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: currency === 'JPY' ? 3 : 2,
    maximumFractionDigits: currency === 'JPY' ? 3 : 5,
  }).format(Number(value));
};

const formatPercent = (value) =>
  Number.isFinite(Number(value)) ? `${Number(value) >= 0 ? '+' : ''}${Number(value).toFixed(2)}%` : '—';

const formatTime = (value) =>
  value
    ? new Date(value * 1000).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC'
    : 'Timestamp unavailable';

const chartTime = (value) => {
  const date = new Date(Number(value) * 1000);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
};

const getLatestBarTime = (bars, eventTime) => {
  let closest = bars[0]?.time ?? null;
  for (const bar of bars) {
    if (bar.time > eventTime) break;
    closest = bar.time;
  }
  return closest;
};

function ForexCharts({ liveTradingMode = false }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const storageIdentity = user?._id || user?.id || user?.email;
  const storageKey = storageIdentity ? `pipguard-forex-demo-${storageIdentity}` : null;

  const [selectedPair, setSelectedPair] = useState('EUR/USD');
  const [pairSearch, setPairSearch] = useState('');
  const [interval, setInterval] = useState('15min');
  const [chartType, setChartType] = useState('candles');
  const [series, setSeries] = useState(null);
  const [seriesLoading, setSeriesLoading] = useState(true);
  const [seriesError, setSeriesError] = useState('');
  const [watchlist, setWatchlist] = useState([]);
  const [watchQuotes, setWatchQuotes] = useState({});
  const [watchlistLoading, setWatchlistLoading] = useState(true);
  const [watchlistError, setWatchlistError] = useState('');
  const [quoteError, setQuoteError] = useState('');
  const [indicators, setIndicators] = useState({
    ema20: true,
    ema50: true,
    ema200: false,
    bollinger: false,
    rsi: false,
    macd: false,
  });
  const [tool, setTool] = useState(null);
  const [drawings, setDrawings] = useState([]);
  const [demo, setDemo] = useState(emptyDemo);
  const [demoLoaded, setDemoLoaded] = useState(false);
  const [demoError, setDemoError] = useState('');
  const [journalSyncError, setJournalSyncError] = useState('');
  const [positionQuotes, setPositionQuotes] = useState({});
  const [positionQuoteError, setPositionQuoteError] = useState('');
  const [units, setUnits] = useState('1000');
  const [stopLoss, setStopLoss] = useState('');
  const [takeProfit, setTakeProfit] = useState('');
  const [demoMessage, setDemoMessage] = useState('');

  const syncClosedTrades = useCallback(async (trades, announce = false) => {
    const pendingTrades = trades.filter((trade) => trade && !trade.journalSynced);
    if (!pendingTrades.length || !storageKey) return;

    setJournalSyncError('');
    try {
      for (let index = 0; index < pendingTrades.length; index += 20) {
        const batch = pendingTrades.slice(index, index + 20);
        await syncForexPracticeTrades(batch.map((trade) => ({
          tradeId: trade.id,
          pair: trade.pair,
          side: trade.side,
          units: Number(trade.units),
          entryPrice: Number(trade.entryPrice),
          exitPrice: Number(trade.exitPrice),
          openedAt: trade.openedAt,
          closedAt: trade.closedAt,
        })));

        const syncedIds = new Set(batch.map((trade) => trade.id));
        try {
          const current = JSON.parse(window.localStorage.getItem(storageKey) || '{"open":[],"closed":[]}');
          const next = {
            ...current,
            closed: current.closed.map((trade) =>
              syncedIds.has(trade.id) ? { ...trade, journalSynced: true } : trade
            ),
          };
          window.localStorage.setItem(storageKey, JSON.stringify(next));
          setDemo(next);
        } catch {
          setDemoError('Trade reached your journal, but its local sync status could not be updated. Re-syncing is safe.');
        }
      }

      if (announce) setDemoMessage('Closed Forex practice trade saved to your Trading Journal.');
    } catch (error) {
      setJournalSyncError(
        error.response?.data?.message ||
          'Practice trade is saved in this browser, but could not be added to your Trading Journal. Retry the sync.'
      );
      if (announce) setDemoMessage('');
    }
  }, [storageKey]);

  const refreshWatchlist = useCallback(async () => {
    setWatchlistLoading(true);
    setWatchlistError('');
    setQuoteError('');

    try {
      const result = await getForexWatchlist();
      setWatchlist(result.items);
    } catch (error) {
      setWatchlistError(error.response?.data?.message || 'Unable to load your Forex watchlist.');
    } finally {
      setWatchlistLoading(false);
    }

    try {
      const result = await getForexWatchlistQuotes();
      setWatchQuotes(Object.fromEntries(result.items.map((item) => [item.pair, item])));
    } catch (error) {
      setQuoteError(error.response?.data?.message || 'Watchlist prices are temporarily unavailable.');
      setWatchQuotes({});
    }
  }, []);

  useEffect(() => {
    refreshWatchlist();
  }, [refreshWatchlist]);

  useEffect(() => {
    if (!selectedPair) return undefined;
    const controller = new AbortController();
    let active = true;
    let refreshInProgress = false;
    setSeriesLoading(true);
    setSeriesError('');
    setSeries(null);

    const loadSeries = async (initial = false) => {
      if (refreshInProgress) return;
      refreshInProgress = true;
      if (initial) setSeriesLoading(true);

      try {
        const result = await getForexSeries(selectedPair, interval, { signal: controller.signal });
        if (active && !controller.signal.aborted) {
          setSeries(result);
          setSeriesError('');
        }
      } catch (error) {
        if (active && !controller.signal.aborted) {
          setSeriesError(error.response?.data?.message || 'Forex data is temporarily unavailable.');
        }
      } finally {
        refreshInProgress = false;
        if (active && !controller.signal.aborted && initial) setSeriesLoading(false);
      }
    };

    let refreshTimer;
    const scheduleRefresh = () => {
      refreshTimer = window.setTimeout(async () => {
        if (document.visibilityState === 'visible') await loadSeries();
        if (active) scheduleRefresh();
      }, 31_000);
    };

    void loadSeries(true).finally(() => {
      if (active) scheduleRefresh();
    });

    return () => {
      active = false;
      window.clearTimeout(refreshTimer);
      controller.abort();
    };
  }, [selectedPair, interval]);

  useEffect(() => {
    if (!storageKey) {
      setDemoLoaded(false);
      setDemo(emptyDemo);
      setJournalSyncError('');
      return;
    }

    setDemoLoaded(false);
    setDemoError('');
    try {
      const raw = window.localStorage.getItem(storageKey);
      const saved = raw ? JSON.parse(raw) : emptyDemo;
      if (!saved || !Array.isArray(saved.open) || !Array.isArray(saved.closed)) {
        throw new Error('Stored practice positions are invalid.');
      }
      setDemo(saved);
      void syncClosedTrades(saved.closed);
    } catch {
      setDemo(emptyDemo);
      setDemoError('Unable to read saved practice trades in this browser. Clear browser storage to continue.');
    } finally {
      setDemoLoaded(true);
    }
  }, [storageKey, syncClosedTrades]);

  const bars = series?.values || [];
  const quoteCurrency = selectedPair.split('/')[1];
  const currentPrice = series?.quote?.price;
  const accountQuotePrices = useMemo(
    () => Object.fromEntries(demo.open.map((trade) => [
      trade.pair,
      trade.pair === selectedPair ? currentPrice : positionQuotes[trade.pair]?.price,
    ])),
    [currentPrice, demo.open, positionQuotes, selectedPair]
  );
  const practiceAccount = calculatePracticeAccount(
    demo,
    accountQuotePrices,
    INITIAL_PRACTICE_BALANCE_USD
  );
  const ema20 = useMemo(() => calculateEMA(bars, 20), [bars]);
  const ema50 = useMemo(() => calculateEMA(bars, 50), [bars]);
  const ema200 = useMemo(() => calculateEMA(bars, 200), [bars]);
  const bollingerBands = useMemo(() => calculateBollingerBands(bars), [bars]);
  const rsi = useMemo(() => calculateRSI(bars, 14), [bars]);
  const macd = useMemo(() => calculateMACD(bars), [bars]);
  const levels = useMemo(
    () => findSupportResistance(bars, Number(currentPrice)),
    [bars, currentPrice]
  );
  const volumeBars = useMemo(() => bars.filter((bar) => bar.volume != null), [bars]);
  const savedPairSet = useMemo(() => new Set(watchlist.map((item) => item.pair)), [watchlist]);
  const activePairInfo = pairs.find((item) => item.pair === selectedPair);
  const latestBar = bars[bars.length - 1];
  const lastCandleDirection = latestBar
    ? latestBar.close > latestBar.open
      ? 'bullish'
      : latestBar.close < latestBar.open
        ? 'bearish'
        : 'neutral'
    : null;
  const filteredPairs = pairs.filter((item) =>
    `${item.pair} ${item.name}`.toLowerCase().includes(pairSearch.trim().toLowerCase())
  );
  const otherOpenPairs = useMemo(
    () => [...new Set(demo.open.map((trade) => trade.pair).filter((pair) => pair !== selectedPair))],
    [demo.open, selectedPair]
  );

  useEffect(() => {
    if (!otherOpenPairs.length) {
      setPositionQuotes({});
      setPositionQuoteError('');
      return undefined;
    }

    let active = true;
    let refreshTimer;
    let refreshInProgress = false;

    const loadPositionQuotes = async () => {
      if (refreshInProgress) return;
      refreshInProgress = true;
      try {
        const result = await getForexQuotes(otherOpenPairs);
        if (active) {
          setPositionQuotes(Object.fromEntries(
            result.quotes.filter((item) => item.quote).map((item) => [item.pair, item.quote])
          ));
          const unavailable = result.quotes.filter((item) => !item.quote);
          setPositionQuoteError(
            unavailable.length
              ? `Provider quotes are unavailable for open positions: ${unavailable.map((item) => item.pair).join(', ')}.`
              : ''
          );
        }
      } catch (error) {
        if (active) {
          setPositionQuotes({});
          setPositionQuoteError(
            error.response?.data?.message || 'Unable to refresh provider quotes for open positions.'
          );
        }
      } finally {
        refreshInProgress = false;
        if (active) scheduleRefresh();
      }
    };

    const scheduleRefresh = () => {
      refreshTimer = window.setTimeout(() => {
        if (document.visibilityState === 'visible') void loadPositionQuotes();
        else scheduleRefresh();
      }, 31_000);
    };

    void loadPositionQuotes();
    return () => {
      active = false;
      window.clearTimeout(refreshTimer);
    };
  }, [otherOpenPairs]);

  const chartMarkers = useMemo(() => {
    if (!bars.length) return [];
    const markerFor = (trade, entry) => {
      const eventTime = entry ? trade.openedAt : trade.closedAt;
      const markerTime = getLatestBarTime(bars, Math.floor(new Date(eventTime).getTime() / 1000));
      if (markerTime == null) return null;
      const isBuy = entry ? trade.side === 'buy' : trade.side === 'sell';
      return {
        time: markerTime,
        position: isBuy ? 'belowBar' : 'aboveBar',
        color: isBuy ? '#a3ff65' : '#ff8585',
        shape: isBuy ? 'arrowUp' : 'arrowDown',
        text: `${entry ? 'Demo' : 'Exit'} ${isBuy ? 'Buy' : 'Sell'}`,
      };
    };

    return [
      ...demo.open.filter((trade) => trade.pair === selectedPair).map((trade) => markerFor(trade, true)),
      ...demo.closed
        .filter((trade) => trade.pair === selectedPair)
        .flatMap((trade) => [markerFor(trade, true), markerFor(trade, false)]),
    ]
      .filter(Boolean)
      .sort((first, second) => first.time - second.time);
  }, [bars, demo, selectedPair]);

  useEffect(() => {
    setDrawings([]);
    setTool(null);
    setStopLoss('');
    setTakeProfit('');
  }, [selectedPair]);

  const toggleIndicator = (key) =>
    setIndicators((current) => ({ ...current, [key]: !current[key] }));

  const persistDemo = (next) => {
    if (!storageKey) {
      setDemoError('Your account could not be identified. Reload after signing in before saving practice trades.');
      return false;
    }
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
      setDemo(next);
      setDemoError('');
      setDemoMessage('Saved locally as a simulated practice trade.');
      return true;
    } catch {
      setDemoError('Your browser could not save practice trades. Check local storage availability.');
      return false;
    }
  };

  const openDemoTrade = (side) => {
    setDemoMessage('');
    const amount = Number(units);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
      setDemoError('Enter a size from 1 to 1,000,000 base-currency units.');
      return;
    }
    if (!Number.isFinite(Number(currentPrice)) || !latestBar) {
      setDemoError('A verified provider quote is required before placing a practice trade.');
      return;
    }
    const bracketError = validateBracketOrder({
      side,
      entryPrice: Number(currentPrice),
      stopLoss,
      takeProfit,
    });
    if (bracketError) {
      setDemoError(bracketError);
      return;
    }
    const trade = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      pair: selectedPair,
      side,
      units: amount,
      entryPrice: Number(currentPrice),
      stopLoss: Number(stopLoss),
      takeProfit: Number(takeProfit),
      openedAt: new Date().toISOString(),
    };
    persistDemo({ ...demo, open: [trade, ...demo.open] });
  };

  const closeDemoTrade = useCallback(async (trade, exitPrice = currentPrice, reason = 'Manual close') => {
    setDemoMessage('');
    const closePrice = Number(exitPrice);
    if (!Number.isFinite(closePrice)) {
      setDemoError('A verified provider quote is required before closing a practice position.');
      return;
    }
    const closedTrade = {
      ...trade,
      exitPrice: closePrice,
      closedAt: new Date().toISOString(),
      exitReason: reason,
      realizedPnl: (trade.side === 'buy' ? 1 : -1) * (closePrice - trade.entryPrice) * trade.units,
    };
    const saved = persistDemo({
      open: demo.open.filter((item) => item.id !== trade.id),
      closed: [closedTrade, ...demo.closed],
    });
    if (saved) {
      await syncClosedTrades([closedTrade]);
      setDemoMessage(
        reason === 'Manual close'
          ? 'Closed simulated practice trade and saved it to your Trading Journal.'
          : `${reason} triggered. Simulated trade closed at ${formatPrice(closePrice, trade.pair.split('/')[1])}.`
      );
    }
  }, [currentPrice, demo, storageKey, syncClosedTrades]);

  useEffect(() => {
    for (const trade of demo.open) {
      const price = trade.pair === selectedPair ? currentPrice : positionQuotes[trade.pair]?.price;
      const exit = getBracketExit(trade, price);
      if (exit) {
        void closeDemoTrade(trade, exit.price, exit.reason);
        break;
      }
    }
  }, [closeDemoTrade, currentPrice, demo.open, positionQuotes, selectedPair]);

  const addPair = async (pair) => {
    setWatchlistError('');
    try {
      const result = await addForexWatchlistItem(pair);
      setWatchlist((current) => [result.item, ...current]);
      await refreshWatchlist();
    } catch (error) {
      setWatchlistError(error.response?.data?.message || 'Unable to add this Forex pair.');
    }
  };

  const removePair = async (pair) => {
    setWatchlistError('');
    try {
      await removeForexWatchlistItem(pair);
      setWatchlist((current) => current.filter((item) => item.pair !== pair));
      setWatchQuotes((current) => {
        const next = { ...current };
        delete next[pair];
        return next;
      });
    } catch (error) {
      setWatchlistError(error.response?.data?.message || 'Unable to remove this Forex pair.');
    }
  };

  const openPracticeTrades = useMemo(
    () => demo.open.filter((trade) => trade.pair === selectedPair),
    [demo.open, selectedPair]
  );
  const practiceOrders = useMemo(
    () => {
      const recentClosedTrade = demo.closed.find((trade) =>
        trade.pair === selectedPair &&
        Number.isFinite(Number(trade.stopLoss)) &&
        Number.isFinite(Number(trade.takeProfit))
      );
      return [
        ...(recentClosedTrade ? [{
          id: recentClosedTrade.id,
          side: recentClosedTrade.side,
          entryPrice: recentClosedTrade.entryPrice,
          stopLoss: recentClosedTrade.stopLoss,
          takeProfit: recentClosedTrade.takeProfit,
          isOpen: false,
        }] : []),
        ...openPracticeTrades.map((trade) => ({
          id: trade.id,
          side: trade.side,
          entryPrice: trade.entryPrice,
          stopLoss: trade.stopLoss,
          takeProfit: trade.takeProfit,
          isOpen: true,
        })),
      ];
    },
    [demo.closed, openPracticeTrades, selectedPair]
  );
  const realizedPnl = demo.closed
    .filter((trade) => trade.pair === selectedPair)
    .reduce((sum, trade) => sum + Number(trade.realizedPnl || 0), 0);

  return (
    <div className="forex-page">
      <header className="forex-header">
        <button className="forex-back" type="button" onClick={() => navigate('/')}>
          <ArrowLeft size={17} /> Dashboard
        </button>
        <div className="forex-brand"><Globe2 size={22} /><span>Pip<span>Guard</span></span></div>
        <span className="forex-market-label">{liveTradingMode ? 'LIVE TRADING' : 'FOREX EDUCATION'}</span>
      </header>

      <main className="forex-content">
        <section className="forex-intro">
          <span className="forex-eyebrow">LIVE PROVIDER PRICES + RISK-FREE PRACTICE</span>
          <h1>{liveTradingMode ? <>Live <span>Trading</span></> : <>Live <span>Trade</span></>}</h1>
          <p>
            Track Twelve Data market prices and place virtual Forex trades with
            bracket orders. Quotes may be delayed by your provider plan; all
            orders and balances are simulated. No broker connection or real money.
          </p>
          <a className="forex-practice-shortcut" href="#forex-practice-panel">
            Open bracket-order practice <ArrowDownRight size={17} />
          </a>
        </section>

        <section className="forex-workspace">
          <aside className="forex-sidebar">
            <div className="forex-section-heading">
              <h2>Currency pairs</h2>
              <p>Choose from the supported Twelve Data Forex instruments.</p>
            </div>
            <label className="forex-search">
              <Search size={16} />
              <input
                value={pairSearch}
                onChange={(event) => setPairSearch(event.target.value)}
                placeholder="Search pair or currency"
                aria-label="Search currency pairs"
              />
            </label>
            <div className="forex-pair-list">
              {filteredPairs.map((item) => (
                <button
                  type="button"
                  key={item.pair}
                  className={`forex-pair-option ${selectedPair === item.pair ? 'active' : ''}`}
                  onClick={() => setSelectedPair(item.pair)}
                >
                  <span><strong>{item.pair}</strong><small>{item.name}</small></span>
                  {selectedPair === item.pair && <Check size={16} />}
                </button>
              ))}
              {!filteredPairs.length && <p className="forex-muted">No supported pair matches that search.</p>}
            </div>

            <div className="forex-watchlist">
              <div className="forex-watchlist-heading">
                <h2><Star size={16} /> Watchlist</h2>
                <span>{watchlist.length}</span>
              </div>
              {watchlistError && <p className="forex-error" role="alert">{watchlistError}</p>}
              {quoteError && <p className="forex-error" role="alert">{quoteError}</p>}
              {watchlistLoading ? <p className="forex-muted">Loading saved pairs...</p> : watchlist.length ? (
                watchlist.map((item) => {
                  const quoteItem = watchQuotes[item.pair];
                  const currency = item.pair.split('/')[1];
                  return (
                    <div className="forex-watch-item" key={item.pair}>
                      <button type="button" onClick={() => setSelectedPair(item.pair)}>
                        <strong>{item.pair}</strong>
                        <small>
                          {quoteItem?.quote
                            ? `${formatPrice(quoteItem.quote.price, currency)}  ${formatPercent(quoteItem.quote.changePercent)}`
                            : quoteItem?.priceError || 'Latest price unavailable'}
                        </small>
                      </button>
                      <button
                        type="button"
                        className="forex-icon-button"
                        aria-label={`Remove ${item.pair} from watchlist`}
                        onClick={() => removePair(item.pair)}
                      ><Trash2 size={15} /></button>
                    </div>
                  );
                })
              ) : <p className="forex-muted">Add a pair to follow its latest available provider price.</p>}
              {!savedPairSet.has(selectedPair) && (
                <button className="forex-add-watchlist" type="button" onClick={() => addPair(selectedPair)}>
                  <Plus size={15} /> Add {selectedPair}
                </button>
              )}
            </div>
          </aside>

          <section className="forex-main">
            <div className="forex-instrument">
              <div className="forex-instrument-title">
                <span className="forex-eyebrow">{activePairInfo?.name || 'Currency pair'}</span>
                <h2>{selectedPair}</h2>
              </div>
              <div className="forex-quote">
                {series?.quote ? (
                  <>
                    <strong>{formatPrice(series.quote.price, quoteCurrency)}</strong>
                    <span className={Number(series.quote.change) >= 0 ? 'forex-positive' : 'forex-negative'}>
                      {formatPrice(series.quote.change, quoteCurrency)} ({formatPercent(series.quote.changePercent)})
                    </span>
                    <small>Provider quote: {formatTime(series.quote.asOf)}</small>
                    {series.quote.bid != null && series.quote.ask != null && (
                      <small>Bid {formatPrice(series.quote.bid, quoteCurrency)} · Ask {formatPrice(series.quote.ask, quoteCurrency)}</small>
                    )}
                    {(series.quote.bid == null || series.quote.ask == null) && (
                      <small>Bid/ask not returned by this provider endpoint.</small>
                    )}
                  </>
                ) : seriesLoading ? <span className="forex-muted">Loading provider quote...</span> : null}
              </div>
            </div>

            <div className="forex-data-notice">
              <span className={`forex-data-dot ${series?.dataStatus === 'live' ? 'live' : ''}`} />
              <strong>
                {series
                  ? series.dataStatus === 'live' ? 'Live provider feed' : 'Delayed provider feed'
                  : seriesLoading ? 'Checking provider status' : 'Provider status unavailable'}
              </strong>
              <span>Source: {series?.source || 'Twelve Data'}</span>
              <span>Selected server setting: {series?.dataStatus || 'not confirmed'}</span>
              <span>Refreshes about every 30 seconds while this page is visible</span>
            </div>

            {seriesError && <div className="forex-error-panel" role="alert">{seriesError}</div>}
            {seriesLoading && <div className="forex-loading">Loading verified candles and quote...</div>}

            {!seriesLoading && series && !bars.length && (
              <div className="forex-loading">No candles were returned for this pair and interval.</div>
            )}

            {!!bars.length && (
              <>
                <div className="forex-controls">
                  <div className="forex-intervals" aria-label="Candle interval">
                    {intervals.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        className={interval === item.value ? 'active' : ''}
                        aria-pressed={interval === item.value}
                        onClick={() => setInterval(item.value)}
                      >{item.label}</button>
                    ))}
                  </div>
                  <div className="forex-chart-types" aria-label="Chart style">
                    {chartTypes.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        className={chartType === item.value ? 'active' : ''}
                        aria-pressed={chartType === item.value}
                        onClick={() => setChartType(item.value)}
                      >{item.label}</button>
                    ))}
                  </div>
                  <div className="forex-indicator-controls" aria-label="Chart indicators">
                    {[
                      ['ema20', 'EMA 20'],
                      ['ema50', 'EMA 50'],
                      ['ema200', 'EMA 200'],
                      ['bollinger', 'Bollinger'],
                      ['rsi', 'RSI 14'],
                      ['macd', 'MACD'],
                    ].map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        className={indicators[key] ? 'active' : ''}
                        aria-pressed={indicators[key]}
                        onClick={() => toggleIndicator(key)}
                      >{label}</button>
                    ))}
                  </div>
                </div>

                <div className="forex-panel">
                  <div className="forex-panel-heading">
                    <h3><CandlestickChart size={17} /> {selectedPair} · {intervals.find((item) => item.value === interval)?.label} · {chartTypes.find((item) => item.value === chartType)?.label}</h3>
                    <span>{bars.length} bars · zoom and scroll enabled</span>
                  </div>
                  <ForexChartCanvas
                    bars={bars}
                    pair={selectedPair}
                    quoteCurrency={quoteCurrency}
                    chartType={chartType}
                    indicators={indicators}
                    ema20={ema20}
                    ema50={ema50}
                    ema200={ema200}
                    bollingerBands={bollingerBands}
                    levels={levels}
                    markers={chartMarkers}
                    practiceOrders={practiceOrders}
                    drawings={drawings}
                    tool={tool}
                    onCompleteDrawing={(drawing) => {
                      setDrawings((current) => [...current, drawing]);
                      setTool(null);
                    }}
                  />
                  <div className="forex-drawing-tools" aria-label="Chart drawing tools">
                    <button
                      type="button"
                      className={tool === 'trendline' ? 'active' : ''}
                      aria-pressed={tool === 'trendline'}
                      onClick={() => setTool((current) => current === 'trendline' ? null : 'trendline')}
                    >Trendline</button>
                    <button
                      type="button"
                      className={tool === 'horizontal' ? 'active' : ''}
                      aria-pressed={tool === 'horizontal'}
                      onClick={() => setTool((current) => current === 'horizontal' ? null : 'horizontal')}
                    >Horizontal S/R</button>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawings([]);
                        setTool(null);
                      }}
                      disabled={!drawings.length}
                    ><Eraser size={14} /> Clear drawings</button>
                    {tool && <span>{tool === 'trendline' ? 'Click two points on the chart.' : 'Click the chart to place a horizontal line.'}</span>}
                  </div>
                </div>

                <div className="forex-explanation-row">
                  <div className={`forex-explanation ${lastCandleDirection || ''}`}>
                    {lastCandleDirection === 'bullish' ? <ArrowUpRight size={17} /> : <ArrowDownRight size={17} />}
                    <div>
                      <strong>{lastCandleDirection ? `${lastCandleDirection[0].toUpperCase()}${lastCandleDirection.slice(1)} candle` : 'Candle unavailable'}</strong>
                      <span>
                        {lastCandleDirection === 'bullish'
                          ? 'The candle closed above its open; this describes that bar, not a forecast.'
                          : lastCandleDirection === 'bearish'
                            ? 'The candle closed below its open; this describes that bar, not a forecast.'
                            : lastCandleDirection === 'neutral'
                              ? 'The candle opened and closed at the same price.'
                              : 'No candle is available to explain yet.'}
                      </span>
                    </div>
                  </div>
                  <div className="forex-level-summary">
                    <strong>Data-derived levels</strong>
                    <span>
                      Support {levels.support.length ? levels.support.map((item) => formatPrice(item.price, quoteCurrency)).join(', ') : 'not identified'}
                    </span>
                    <span>
                      Resistance {levels.resistance.length ? levels.resistance.map((item) => formatPrice(item.price, quoteCurrency)).join(', ') : 'not identified'}
                    </span>
                  </div>
                </div>

                {volumeBars.length > 0 && (
                  <div className="forex-panel forex-subpanel">
                    <div className="forex-panel-heading"><h3>Provider-reported volume</h3><span>Not consolidated across spot Forex venues</span></div>
                    <ResponsiveContainer width="100%" height={135}>
                      <BarChart data={volumeBars} margin={{ top: 5, right: 12, bottom: 0, left: 0 }}>
                        <CartesianGrid stroke="#1b2b40" vertical={false} />
                        <XAxis dataKey="time" tickFormatter={chartTime} stroke="#8190a4" tickLine={false} axisLine={false} minTickGap={45} />
                        <YAxis stroke="#8190a4" tickLine={false} axisLine={false} width={45} />
                        <Tooltip
                          labelFormatter={(value) => chartTime(value)}
                          contentStyle={{ background: '#101b2c', border: '1px solid #26364b', borderRadius: 8 }}
                        />
                        <Bar dataKey="volume" fill="#6cae55" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
                {!volumeBars.length && (
                  <div className="forex-panel forex-subpanel">
                    <div className="forex-panel-heading"><h3>Volume unavailable</h3><span>Not consolidated across spot Forex venues</span></div>
                    <p className="forex-muted">The provider returned no volume field for these candles, so PipGuard does not infer or fabricate volume.</p>
                  </div>
                )}

                <div className="forex-indicator-grid">
                  {indicators.rsi && (
                    <div className="forex-panel forex-subpanel">
                      <div className="forex-panel-heading"><h3>RSI (14)</h3><span>Momentum, 0-100</span></div>
                      {rsi.length ? (
                        <ResponsiveContainer width="100%" height={155}>
                          <LineChart data={rsi}>
                            <CartesianGrid stroke="#1b2b40" strokeDasharray="3 3" />
                            <XAxis dataKey="time" tickFormatter={chartTime} stroke="#8190a4" tickLine={false} axisLine={false} minTickGap={40} />
                            <YAxis domain={[0, 100]} stroke="#8190a4" tickLine={false} axisLine={false} width={35} />
                            <Tooltip labelFormatter={(value) => chartTime(value)} contentStyle={{ background: '#101b2c', border: '1px solid #26364b', borderRadius: 8 }} />
                            <ReferenceLine y={70} stroke="#ff7272" strokeDasharray="4 4" />
                            <ReferenceLine y={30} stroke="#a3ff65" strokeDasharray="4 4" />
                            <Line type="monotone" dataKey="value" name="RSI" stroke="#c49bff" dot={false} strokeWidth={2} />
                          </LineChart>
                        </ResponsiveContainer>
                      ) : <p className="forex-muted">At least 15 candles are needed to calculate RSI.</p>}
                    </div>
                  )}
                  {indicators.macd && (
                    <div className="forex-panel forex-subpanel">
                      <div className="forex-panel-heading"><h3>MACD (12, 26, 9)</h3><span>Trend momentum</span></div>
                      {macd.length ? (
                        <ResponsiveContainer width="100%" height={155}>
                          <LineChart data={macd}>
                            <CartesianGrid stroke="#1b2b40" strokeDasharray="3 3" />
                            <XAxis dataKey="time" tickFormatter={chartTime} stroke="#8190a4" tickLine={false} axisLine={false} minTickGap={40} />
                            <YAxis stroke="#8190a4" tickLine={false} axisLine={false} width={50} />
                            <Tooltip labelFormatter={(value) => chartTime(value)} contentStyle={{ background: '#101b2c', border: '1px solid #26364b', borderRadius: 8 }} />
                            <ReferenceLine y={0} stroke="#627187" />
                            <Line type="monotone" dataKey="macd" name="MACD" stroke="#72bbff" dot={false} strokeWidth={2} />
                            <Line type="monotone" dataKey="signal" name="Signal" stroke="#c49bff" dot={false} strokeWidth={2} />
                          </LineChart>
                        </ResponsiveContainer>
                      ) : <p className="forex-muted">At least 26 candles are needed to calculate MACD.</p>}
                    </div>
                  )}
                </div>

                <div className="forex-legend">
                  <strong>Indicator guide</strong>
                  <span><i className="legend-ema20" /> EMA 20: shorter-term average of candle closes.</span>
                  <span><i className="legend-ema50" /> EMA 50: longer-term average of candle closes.</span>
                  <span><i className="legend-ema200" /> EMA 200: long-term average of candle closes.</span>
                  <span><i className="legend-bollinger" /> Bollinger Bands: 20-period average with two standard deviations.</span>
                  <span><i className="legend-rsi" /> RSI: momentum reading; 70/30 are common reference levels, not signals.</span>
                  <span><i className="legend-level" /> Support/resistance: recent local candle pivots, not guaranteed price floors or ceilings.</span>
                  <span><i className="legend-marker" /> Demo markers: hypothetical practice entries and exits only.</span>
                </div>
              </>
            )}

            <section className="forex-demo" id="forex-practice-panel">
              <div className="forex-demo-heading">
                <div><span className="forex-demo-badge">SIMULATED</span><h2>Bracket-order practice</h2></div>
                <p>No broker connection or real orders. Open practice positions stay in this browser; stop-loss and take-profit trigger on refreshed provider quotes. Closed positions are synced to your Trading Journal. Simulated P/L excludes spread and trading costs.</p>
              </div>
              {demoError && <p className="forex-error" role="alert">{demoError}</p>}
              {positionQuoteError && <p className="forex-error" role="alert">{positionQuoteError}</p>}
              {journalSyncError && (
                <div>
                  <p className="forex-error" role="alert">{journalSyncError}</p>
                  <button
                    className="forex-add-watchlist"
                    type="button"
                    onClick={() => syncClosedTrades(demo.closed, true)}
                  >Retry journal sync</button>
                </div>
              )}
              {demoMessage && <p className="forex-success" role="status">{demoMessage}</p>}
              <div className="forex-demo-summary forex-account-summary" aria-label="Virtual account summary">
                <div>
                  <span>Virtual balance (USD)</span>
                  <strong>{formatPrice(practiceAccount.balanceUsd, 'USD')}</strong>
                </div>
                <div>
                  <span>Open positions</span>
                  <strong>{demo.open.length}</strong>
                </div>
                <div>
                  <span>Unrealized P/L (USD)</span>
                  <strong className={
                    practiceAccount.unrealizedPnlUsd == null
                      ? ''
                      : practiceAccount.unrealizedPnlUsd >= 0
                        ? 'forex-positive'
                        : 'forex-negative'
                  }>
                    {formatPrice(practiceAccount.unrealizedPnlUsd, 'USD')}
                  </strong>
                </div>
                <div>
                  <span>Virtual equity (USD)</span>
                  <strong>{formatPrice(practiceAccount.equityUsd, 'USD')}</strong>
                </div>
              </div>
              <div className="forex-demo-summary">
                <div><span>Open {selectedPair} positions</span><strong>{openPracticeTrades.length}</strong></div>
                <div><span>Simulated realized P/L</span><strong className={realizedPnl >= 0 ? 'forex-positive' : 'forex-negative'}>{formatPrice(realizedPnl, quoteCurrency)}</strong></div>
              </div>
              <div className="forex-practice-form">
                <label>
                  <span>Position size ({selectedPair.split('/')[0]} units)</span>
                  <input
                    type="number"
                    min="1"
                    max="1000000"
                    step="1"
                    value={units}
                    onChange={(event) => {
                      setUnits(event.target.value);
                      setDemoError('');
                    }}
                    disabled={!demoLoaded}
                  />
                </label>
                <label>
                  <span>Stop loss ({quoteCurrency})</span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={stopLoss}
                    onChange={(event) => {
                      setStopLoss(event.target.value);
                      setDemoError('');
                    }}
                    placeholder="Required"
                    disabled={!demoLoaded}
                  />
                  <small>Below entry for Buy · above for Sell</small>
                </label>
                <label>
                  <span>Take profit ({quoteCurrency})</span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={takeProfit}
                    onChange={(event) => {
                      setTakeProfit(event.target.value);
                      setDemoError('');
                    }}
                    placeholder="Required"
                    disabled={!demoLoaded}
                  />
                  <small>Above entry for Buy · below for Sell</small>
                </label>
                <button
                  type="button"
                  className="forex-buy-button"
                  onClick={() => openDemoTrade('buy')}
                  disabled={!series?.quote || !demoLoaded}
                >Simulate Buy at {formatPrice(Number(currentPrice), quoteCurrency)}</button>
                <button
                  type="button"
                  className="forex-sell-button"
                  onClick={() => openDemoTrade('sell')}
                  disabled={!series?.quote || !demoLoaded}
                >Simulate Sell at {formatPrice(Number(currentPrice), quoteCurrency)}</button>
              </div>
              {demo.open.length > 0 && (
                <div className="forex-open-positions">
                  <h3>Open simulated positions</h3>
                  {demo.open.map((trade) => {
                    const tradePrice = trade.pair === selectedPair
                      ? currentPrice
                      : positionQuotes[trade.pair]?.price;
                    const tradeQuoteCurrency = trade.pair.split('/')[1];
                    const hasCurrentQuote = tradePrice != null && Number.isFinite(Number(tradePrice));
                    const pnl = hasCurrentQuote
                      ? (trade.side === 'buy' ? 1 : -1) * (Number(tradePrice) - trade.entryPrice) * trade.units
                      : null;
                    return (
                      <div className="forex-position-row" key={trade.id}>
                        <div>
                          <strong className={trade.side === 'buy' ? 'forex-positive' : 'forex-negative'}>
                            {trade.side.toUpperCase()} {trade.units.toLocaleString()} {trade.pair.split('/')[0]} · {trade.pair}
                          </strong>
                          <small>
                            Entry {formatPrice(trade.entryPrice, tradeQuoteCurrency)} · Current {formatPrice(tradePrice, tradeQuoteCurrency)} · Stop loss {trade.stopLoss == null ? '—' : formatPrice(trade.stopLoss, tradeQuoteCurrency)} · Take profit {trade.takeProfit == null ? '—' : formatPrice(trade.takeProfit, tradeQuoteCurrency)} · {formatTime(Math.floor(new Date(trade.openedAt).getTime() / 1000))}
                          </small>
                        </div>
                        <strong className={pnl == null ? '' : pnl >= 0 ? 'forex-positive' : 'forex-negative'}>
                          {formatPrice(pnl, tradeQuoteCurrency)}
                        </strong>
                        <button
                          type="button"
                          onClick={() => closeDemoTrade(trade, Number(tradePrice))}
                          disabled={!hasCurrentQuote}
                        >
                          Close practice trade
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              {demo.closed.some((trade) => trade.pair === selectedPair) && (
                <div className="forex-closed-trades">
                  <h3>Recent simulated results</h3>
                  {demo.closed.filter((trade) => trade.pair === selectedPair).slice(0, 5).map((trade) => (
                    <div className="forex-closed-row" key={`${trade.id}-closed`}>
                      <span>{trade.side.toUpperCase()} {trade.units.toLocaleString()} · {formatPrice(trade.entryPrice, quoteCurrency)} to {formatPrice(trade.exitPrice, quoteCurrency)}</span>
                      <strong className={trade.realizedPnl >= 0 ? 'forex-positive' : 'forex-negative'}>
                        {formatPrice(trade.realizedPnl, quoteCurrency)}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </section>
        </section>

        <p className="forex-disclaimer">
          Market data comes from Twelve Data; Forex volume is not consolidated across venues and may be absent.
          Quotes refresh every 30 seconds and may be delayed by the provider. All practice entries, stop-losses,
          take-profits, exits, markers, and results are simulated and are not investment advice.
        </p>
      </main>
    </div>
  );
}

export default ForexCharts;
