import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BookOpen,
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  createJournalEntry,
  deleteJournalEntry,
  getJournal,
  updateJournalEntry,
} from '../api/journal.api.js';
import './TradingJournal.css';

const emptyForm = {
  stockName: '',
  symbol: '',
  buyPrice: '',
  sellPrice: '',
  quantity: '',
  buyDate: '',
  sellDate: '',
  tradeType: 'Intraday',
  strategy: '',
  entryReason: '',
  exitReason: '',
  stopLoss: '',
  targetPrice: '',
  charges: '0',
  notes: '',
};

const formatCurrency = (value, currency = 'INR') =>
  new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const formatTradePrice = (entry, value) => {
  if (entry.assetClass !== 'Forex') return formatCurrency(value, entry.currency || 'INR');
  const decimals = entry.currency === 'JPY' ? 3 : 5;
  return `${Number(value).toFixed(decimals)} ${entry.currency}`;
};

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString('en-IN', {
        dateStyle: 'medium',
        timeZone: 'UTC',
      })
    : '—';

const asDateInput = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '');

const toFormValues = (entry) => ({
  ...entry,
  buyPrice: String(entry.buyPrice),
  sellPrice: String(entry.sellPrice),
  quantity: String(entry.quantity),
  buyDate: asDateInput(entry.buyDate),
  sellDate: asDateInput(entry.sellDate),
  stopLoss: entry.stopLoss == null ? '' : String(entry.stopLoss),
  targetPrice: entry.targetPrice == null ? '' : String(entry.targetPrice),
  charges: String(entry.charges),
});

const toPayload = (form) => ({
  stockName: form.stockName.trim(),
  symbol: form.symbol.trim().toUpperCase(),
  buyPrice: Number(form.buyPrice),
  sellPrice: Number(form.sellPrice),
  quantity: Number(form.quantity),
  stopLoss: form.stopLoss === '' ? null : Number(form.stopLoss),
  targetPrice: form.targetPrice === '' ? null : Number(form.targetPrice),
  charges: Number(form.charges),
  tradeType: form.tradeType,
  strategy: form.strategy,
  entryReason: form.entryReason,
  exitReason: form.exitReason,
  notes: form.notes,
});

const exportCsv = (entries) => {
  const columns = [
    ['Asset class', 'assetClass'],
    ['Stock name', 'stockName'],
    ['Symbol', 'symbol'],
    ['Currency', 'currency'],
    ['Side', 'side'],
    ['Trade type', 'tradeType'],
    ['Buy date', 'buyDate'],
    ['Sell date', 'sellDate'],
    ['Buy/entry price', 'buyPrice'],
    ['Sell/exit price', 'sellPrice'],
    ['Quantity', 'quantity'],
    ['Investment', 'investmentAmount'],
    ['Selling amount', 'sellingAmount'],
    ['Gross P/L', 'grossProfitLoss'],
    ['Charges', 'charges'],
    ['Net P/L', 'netProfitLoss'],
    ['P/L %', 'profitLossPercent'],
    ['Strategy', 'strategy'],
    ['Entry reason', 'entryReason'],
    ['Exit reason', 'exitReason'],
    ['Stop-loss', 'stopLoss'],
    ['Target', 'targetPrice'],
    ['Notes', 'notes'],
  ];
  const escapeCell = (value) => {
    const text = String(value ?? '');
    const safeText =
      typeof value === 'string' && /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
    return `"${safeText.replace(/"/g, '""')}"`;
  };
  const rows = [
    columns.map(([label]) => label),
    ...entries.map((entry) =>
      columns.map(([, key]) =>
        key === 'buyDate' || key === 'sellDate' ? asDateInput(entry[key]) : entry[key]
      )
    ),
  ];
  const blob = new Blob([rows.map((row) => row.map(escapeCell).join(',')).join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'pipguard-trading-journal.csv';
  anchor.click();
  URL.revokeObjectURL(url);
};

function TradingJournal() {
  const navigate = useNavigate();
  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState({});
  const [monthlyPerformance, setMonthlyPerformance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [requestError, setRequestError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [detailEntry, setDetailEntry] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [filters, setFilters] = useState({
    search: '',
    from: '',
    to: '',
    tradeType: '',
    outcome: '',
  });

  const loadJournal = useCallback(async (signal) => {
    setLoading(true);
    setRequestError('');

    try {
      const result = await getJournal(
        Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
        { signal }
      );
      setEntries(result.entries);
      setSummary(result.summary);
      setMonthlyPerformance(result.monthlyPerformance);
    } catch (error) {
      if (error.code !== 'ERR_CANCELED') {
        setRequestError(error.response?.data?.message || 'Could not load your journal.');
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => loadJournal(controller.signal), 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadJournal]);

  const chartData = useMemo(() => monthlyPerformance.slice(-12), [monthlyPerformance]);
  const profitLossByCurrency = useMemo(
    () => summary.profitLossByCurrency?.length
      ? summary.profitLossByCurrency
      : [{ currency: 'INR', netProfitLoss: summary.totalProfitLoss ?? 0 }],
    [summary]
  );

  const openNewForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormError('');
    setFormOpen(true);
  };

  const openEditForm = (entry) => {
    setEditingId(entry._id);
    setForm(toFormValues(entry));
    setFormError('');
    setDetailEntry(null);
    setFormOpen(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');

    try {
      const payload = toPayload(form);
      if (editingId) await updateJournalEntry(editingId, payload);
      else await createJournalEntry(payload);
      setFormOpen(false);
      setEditingId(null);
      setForm(emptyForm);
      await loadJournal();
    } catch (error) {
      setFormError(
        error.response?.data?.errors?.map((item) => item.message).join(' ') ||
          error.response?.data?.message ||
          'Unable to save this trade.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (entry) => {
    if (!window.confirm(`Delete the ${entry.symbol} journal entry? This cannot be undone.`)) return;

    try {
      await deleteJournalEntry(entry._id);
      if (detailEntry?._id === entry._id) setDetailEntry(null);
      await loadJournal();
    } catch (error) {
      setRequestError(error.response?.data?.message || 'Unable to delete this trade.');
    }
  };

  const updateForm = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const setFilter = (event) => {
    const { name, value } = event.target;
    setFilters((current) => ({ ...current, [name]: value }));
  };

  const isForexForm = form.assetClass === 'Forex';
  const formCurrency = isForexForm ? form.currency : 'INR';
  const formFields = [
    { name: 'stockName', label: isForexForm ? 'Currency pair name' : 'Stock name', type: 'text', required: true },
    { name: 'symbol', label: 'Symbol', type: 'text', required: true },
    { name: 'buyPrice', label: `${isForexForm ? 'Entry' : 'Buy'} price (${formCurrency})`, type: 'number', required: true, min: '0.01', step: 'any' },
    { name: 'sellPrice', label: `${isForexForm ? 'Exit' : 'Sell'} price (${formCurrency})`, type: 'number', required: true, min: '0.01', step: 'any' },
    { name: 'quantity', label: 'Quantity', type: 'number', required: true, min: '0.000001', step: 'any' },
    { name: 'buyDate', label: 'Buy date', type: 'date', required: true },
    { name: 'sellDate', label: 'Sell date', type: 'date', required: true },
    { name: 'stopLoss', label: `Stop-loss (${formCurrency})`, type: 'number', min: '0', step: 'any' },
    { name: 'targetPrice', label: `Target price (${formCurrency})`, type: 'number', min: '0', step: 'any' },
    { name: 'charges', label: `Brokerage & charges (${formCurrency})`, type: 'number', required: true, min: '0', step: 'any' },
  ];

  return (
    <div className="journal-page">
      <header className="journal-header">
        <button className="journal-back" type="button" onClick={() => navigate('/')}>
          <span aria-hidden="true">←</span> Dashboard
        </button>
        <div className="journal-brand">
          <BookOpen size={22} />
          <span>Pip<span>Guard</span></span>
        </div>
        <button className="journal-add" type="button" onClick={openNewForm}>
          <Plus size={17} /> Add trade
        </button>
      </header>

      <main className="journal-content">
        <section className="journal-intro">
          <span className="journal-eyebrow">YOUR PERFORMANCE, CLEARLY TRACKED</span>
          <h1>Trading <span>Journal</span></h1>
          <p>Review every decision, measure your edge, and build disciplined habits.</p>
        </section>

        {requestError && <div className="journal-alert" role="alert">{requestError}</div>}

        <section className="journal-stats" aria-label="Journal performance summary">
          <article className="journal-stat">
            <span>Total trades</span><strong>{summary.totalTrades ?? 0}</strong>
            <small>Recorded closed trades</small>
          </article>
          <article className="journal-stat">
            <span>Winning trades</span><strong className="positive">{summary.winningTrades ?? 0}</strong>
            <small>{summary.losingTrades ?? 0} losing · {summary.breakevenTrades ?? 0} breakeven</small>
          </article>
          <article className="journal-stat">
            <span>Win rate</span><strong>{summary.winRate ?? 0}%</strong>
            <small>Wins as a share of all trades</small>
          </article>
          <article className="journal-stat">
            <span>Net profit / loss</span>
            <div className="journal-currency-totals">
              {profitLossByCurrency.map(({ currency, netProfitLoss }) => (
                <strong
                  key={currency}
                  className={netProfitLoss >= 0 ? 'positive' : 'negative'}
                >{formatCurrency(netProfitLoss, currency)}</strong>
              ))}
            </div>
            <small>Grouped by currency; Forex values are not combined with INR.</small>
          </article>
        </section>

        <section className="journal-chart-card">
          <div className="journal-section-heading">
            <div><h2>Monthly INR performance</h2><p>INR-denominated P/L by sell date, after charges</p></div>
          </div>
          {chartData.length ? (
            <div className="journal-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
                  <CartesianGrid stroke="#243449" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" stroke="#8190a4" tickLine={false} axisLine={false} />
                  <YAxis
                    stroke="#8190a4"
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value) => `₹${Number(value).toLocaleString('en-IN')}`}
                    width={76}
                  />
                  <Tooltip
                    formatter={(value) => [formatCurrency(value), 'Net P/L']}
                    contentStyle={{ background: '#101b2c', border: '1px solid #26364b', borderRadius: 10 }}
                    labelStyle={{ color: '#f3f6fc' }}
                  />
                  <ReferenceLine y={0} stroke="#526176" />
                  <Bar dataKey="netProfitLoss" fill="#a3ff65" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="journal-chart-empty">Monthly INR results appear when you record equity trades.</div>
          )}
        </section>

        <section className="journal-history">
          <div className="journal-section-heading">
            <div><h2>Trade history</h2><p>Search, filter, inspect, and export your records.</p></div>
            <button
              className="journal-secondary"
              type="button"
              onClick={() => exportCsv(entries)}
              disabled={!entries.length}
            >
              <Download size={16} /> Export CSV
            </button>
          </div>
          <div className="journal-filters">
            <label className="journal-search">
              <Search size={17} />
              <input name="search" value={filters.search} onChange={setFilter} placeholder="Search stock or symbol" />
            </label>
            <label><span>From sell date</span><input type="date" name="from" value={filters.from} onChange={setFilter} /></label>
            <label><span>To sell date</span><input type="date" name="to" value={filters.to} onChange={setFilter} /></label>
            <label>
              <span>Trade type</span>
              <select name="tradeType" value={filters.tradeType} onChange={setFilter}>
                <option value="">All types</option><option>Intraday</option><option>Swing</option><option>Positional</option>
              </select>
            </label>
            <label>
              <span>Outcome</span>
              <select name="outcome" value={filters.outcome} onChange={setFilter}>
                <option value="">All outcomes</option><option value="win">Winning</option><option value="loss">Losing</option><option value="breakeven">Breakeven</option>
              </select>
            </label>
          </div>

          <div className="journal-table-wrap">
            <table className="journal-table">
              <thead>
                <tr><th>Asset</th><th>Close date</th><th>Type</th><th>Buy/entry → sell/exit</th><th>Qty</th><th>Net P/L</th><th>Result</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="8" className="journal-table-message">Loading your trades…</td></tr>
                ) : entries.length ? entries.map((entry) => (
                  <tr key={entry._id}>
                    <td>
                      <strong>{entry.assetClass === 'Forex' ? entry.symbol : entry.stockName}</strong>
                      <small>{entry.assetClass === 'Forex' ? `Forex practice · ${entry.side}` : entry.symbol}</small>
                    </td>
                    <td>{formatDate(entry.sellDate)}</td>
                    <td>{entry.assetClass === 'Forex' ? 'Forex demo' : entry.tradeType}</td>
                    <td>
                      {formatTradePrice(entry, entry.buyPrice)}
                      {' '}<span className="muted">→</span>{' '}
                      {formatTradePrice(entry, entry.sellPrice)}
                    </td>
                    <td>{entry.quantity}</td>
                    <td className={entry.netProfitLoss >= 0 ? 'positive' : 'negative'}>
                      {formatCurrency(entry.netProfitLoss, entry.currency || 'INR')}<small>{entry.profitLossPercent}%</small>
                    </td>
                    <td><span className={`journal-result ${entry.netProfitLoss > 0 ? 'win' : entry.netProfitLoss < 0 ? 'loss' : 'even'}`}>
                      {entry.netProfitLoss > 0 ? 'Win' : entry.netProfitLoss < 0 ? 'Loss' : 'Even'}
                    </span></td>
                    <td>
                      <div className="journal-actions">
                        <button type="button" aria-label={`View ${entry.symbol}`} title="View details" onClick={() => setDetailEntry(entry)}><BookOpen size={16} /></button>
                        <button type="button" aria-label={`Edit ${entry.symbol}`} title="Edit trade" onClick={() => openEditForm(entry)}><Edit3 size={16} /></button>
                        <button type="button" aria-label={`Delete ${entry.symbol}`} title="Delete trade" onClick={() => handleDelete(entry)}><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan="8" className="journal-table-message">
                    <BookOpen size={24} /><strong>No trades found</strong>
                    <span>{Object.values(filters).some(Boolean) ? 'Try adjusting your filters.' : 'Add your first completed trade to start tracking performance.'}</span>
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="journal-privacy">Your journal is private to your PipGuard account.</p>
        </section>
      </main>

      {formOpen && (
        <div className="journal-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setFormOpen(false);
        }}>
          <section className="journal-modal" role="dialog" aria-modal="true" aria-labelledby="journal-form-title">
            <div className="journal-modal-heading">
              <div><span className="journal-eyebrow">{editingId ? 'UPDATE RECORD' : 'NEW RECORD'}</span><h2 id="journal-form-title">{editingId ? 'Edit trade' : 'Add a trade'}</h2></div>
              <button type="button" className="journal-icon-button" aria-label="Close form" onClick={() => setFormOpen(false)}><X size={20} /></button>
            </div>
            {formError && <div className="journal-alert" role="alert">{formError}</div>}
            <form onSubmit={handleSave}>
              <div className="journal-form-grid">
                {formFields.map((field) => (
                  <label key={field.name}>
                    <span>{field.label}</span>
                    <input
                      name={field.name}
                      type={field.type}
                      value={form[field.name]}
                      onChange={updateForm}
                      required={field.required}
                      min={field.min}
                      step={field.step}
                    />
                  </label>
                ))}
                <label>
                  <span>Trade type</span>
                  <select name="tradeType" value={form.tradeType} onChange={updateForm}>
                    <option>Intraday</option><option>Swing</option><option>Positional</option>
                  </select>
                </label>
                <label>
                  <span>Strategy used</span>
                  <input name="strategy" value={form.strategy} onChange={updateForm} required maxLength="120" />
                </label>
                <label className="journal-form-wide">
                  <span>Entry reason</span>
                  <textarea name="entryReason" value={form.entryReason} onChange={updateForm} required maxLength="2000" rows="2" />
                </label>
                <label className="journal-form-wide">
                  <span>Exit reason</span>
                  <textarea name="exitReason" value={form.exitReason} onChange={updateForm} required maxLength="2000" rows="2" />
                </label>
                <label className="journal-form-wide">
                  <span>Notes</span>
                  <textarea name="notes" value={form.notes} onChange={updateForm} maxLength="5000" rows="3" />
                </label>
              </div>
              <p className="journal-calculation-note">P/L and percentage are calculated on the server from your prices, quantity, and charges.</p>
              <div className="journal-modal-actions">
                <button type="button" className="journal-secondary" onClick={() => setFormOpen(false)}>Cancel</button>
                <button type="submit" className="journal-add" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Save trade'}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {detailEntry && (
        <div className="journal-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setDetailEntry(null);
        }}>
          <section className="journal-modal journal-detail-modal" role="dialog" aria-modal="true" aria-labelledby="journal-detail-title">
            <div className="journal-modal-heading">
              <div>
                <span className="journal-eyebrow">
                  {detailEntry.symbol} · {detailEntry.assetClass === 'Forex' ? `Forex practice · ${detailEntry.side}` : detailEntry.tradeType}
                </span>
                <h2 id="journal-detail-title">{detailEntry.stockName}</h2>
              </div>
              <button type="button" className="journal-icon-button" aria-label="Close details" onClick={() => setDetailEntry(null)}><X size={20} /></button>
            </div>
            <div className="journal-detail-grid">
              <div><span>Buy date</span><strong>{formatDate(detailEntry.buyDate)}</strong></div>
              <div><span>Sell date</span><strong>{formatDate(detailEntry.sellDate)}</strong></div>
              <div><span>{detailEntry.assetClass === 'Forex' ? 'Entry price' : 'Buy price'}</span><strong>{formatTradePrice(detailEntry, detailEntry.buyPrice)}</strong></div>
              <div><span>{detailEntry.assetClass === 'Forex' ? 'Exit price' : 'Sell price'}</span><strong>{formatTradePrice(detailEntry, detailEntry.sellPrice)}</strong></div>
              <div><span>Quantity</span><strong>{detailEntry.quantity}</strong></div>
              <div><span>Investment</span><strong>{formatCurrency(detailEntry.investmentAmount, detailEntry.currency || 'INR')}</strong></div>
              <div><span>Selling amount</span><strong>{formatCurrency(detailEntry.sellingAmount, detailEntry.currency || 'INR')}</strong></div>
              <div><span>Gross P/L</span><strong>{formatCurrency(detailEntry.grossProfitLoss, detailEntry.currency || 'INR')}</strong></div>
              <div><span>Charges</span><strong>{formatCurrency(detailEntry.charges, detailEntry.currency || 'INR')}</strong></div>
              <div><span>Net P/L</span><strong className={detailEntry.netProfitLoss >= 0 ? 'positive' : 'negative'}>{formatCurrency(detailEntry.netProfitLoss, detailEntry.currency || 'INR')} ({detailEntry.profitLossPercent}%)</strong></div>
              <div><span>Stop-loss</span><strong>{detailEntry.stopLoss == null ? '—' : formatTradePrice(detailEntry, detailEntry.stopLoss)}</strong></div>
              <div><span>Target</span><strong>{detailEntry.targetPrice == null ? '—' : formatTradePrice(detailEntry, detailEntry.targetPrice)}</strong></div>
              <div className="journal-detail-wide"><span>Strategy</span><strong>{detailEntry.strategy}</strong></div>
              <div className="journal-detail-wide"><span>Entry reason</span><p>{detailEntry.entryReason}</p></div>
              <div className="journal-detail-wide"><span>Exit reason</span><p>{detailEntry.exitReason}</p></div>
              <div className="journal-detail-wide"><span>Notes</span><p>{detailEntry.notes || '—'}</p></div>
            </div>
            <div className="journal-modal-actions">
              <button type="button" className="journal-secondary" onClick={() => openEditForm(detailEntry)}><Edit3 size={16} /> Edit</button>
              <button type="button" className="journal-add" onClick={() => handleDelete(detailEntry)}><Trash2 size={16} /> Delete</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default TradingJournal;
