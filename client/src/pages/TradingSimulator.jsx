
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Wallet,
  TrendingUp,
  History,
  Play,
  Trash2,
  Activity,
} from 'lucide-react';
import './TradingSimulator.css';

function TradingSimulator() {
  const navigate = useNavigate();

  const [balance, setBalance] = useState(10000);
  const [pair, setPair] = useState('EUR/USD');
  const [position, setPosition] = useState('Buy');
  const [entryPrice, setEntryPrice] = useState('1.0850');
  const [exitPrice, setExitPrice] = useState('1.0900');
  const [quantity, setQuantity] = useState('1000');
  const [history, setHistory] = useState([]);
  const [message, setMessage] = useState('');

  const entry = Number(entryPrice);
  const exit = Number(exitPrice);
  const units = Number(quantity);

  const validInputs =
    entryPrice !== '' &&
    exitPrice !== '' &&
    quantity !== '' &&
    Number.isFinite(entry) &&
    Number.isFinite(exit) &&
    Number.isFinite(units) &&
    entry > 0 &&
    exit > 0 &&
    units > 0;

  const profit = validInputs
    ? (position === 'Buy' ? exit - entry : entry - exit) * units
    : 0;

  const executeTrade = () => {
    if (!validInputs) {
      setMessage('Please enter valid positive prices and quantity.');
      return;
    }

    const newBalance = balance + profit;

    if (newBalance < 0) {
      setMessage('Insufficient virtual balance to execute this trade.');
      return;
    }

    const trade = {
      id: Date.now(),
      pair,
      position,
      entry,
      exit,
      units,
      profit,
      date: new Date().toLocaleString(),
    };

    setHistory((previous) => [trade, ...previous]);
    setBalance(newBalance);
    setMessage(
      `Trade executed successfully! ${
        profit >= 0 ? 'Profit' : 'Loss'
      }: $${Math.abs(profit).toFixed(2)}`
    );
  };

  const clearHistory = () => {
    setHistory([]);
    setMessage('Trade history cleared.');
  };

  return (
    <div className="simulator-page">

      <header className="simulator-header">
        <div className="simulator-logo">
          <Activity size={27} />
          <span>PipGuard</span>
        </div>

        <button onClick={() => navigate(-1)}>
          <ArrowLeft size={17} />
          Back
        </button>
      </header>

      <main className="simulator-container">

        <section className="simulator-hero">
          <span>RISK-FREE PRACTICE</span>
          <h1>Trading Simulator</h1>
          <p>
            Practice your trading strategies, test your decisions,
            and improve your trading discipline with virtual money.
          </p>
        </section>

        <section className="simulator-balance">
          <div className="balance-icon">
            <Wallet size={30} />
          </div>

          <div>
            <span>VIRTUAL ACCOUNT BALANCE</span>
            <h2>${balance.toFixed(2)}</h2>
            <p className="profit-text">
              Practice account · No real money involved
            </p>
          </div>
        </section>

        <section className="simulator-card">

          <h2>
            <TrendingUp size={24} />
            Execute a Virtual Trade
          </h2>

          <div className="simulator-fields">

            <label>
              Trading Pair
              <select
                value={pair}
                onChange={(e) => setPair(e.target.value)}
              >
                <option value="EUR/USD">EUR/USD</option>
                <option value="GBP/USD">GBP/USD</option>
                <option value="USD/JPY">USD/JPY</option>
                <option value="AUD/USD">AUD/USD</option>
                <option value="USD/CAD">USD/CAD</option>
                <option value="EUR/GBP">EUR/GBP</option>
                <option value="XAU/USD">XAU/USD</option>
              </select>
            </label>

            <label>
              Position Type
              <select
                value={position}
                onChange={(e) => setPosition(e.target.value)}
              >
                <option value="Buy">Buy (Long)</option>
                <option value="Sell">Sell (Short)</option>
              </select>
            </label>

            <label>
              Entry Price
              <input
                type="number"
                step="any"
                min="0"
                placeholder="Enter entry price"
                value={entryPrice}
                onChange={(e) => setEntryPrice(e.target.value)}
              />
            </label>

            <label>
              Exit Price
              <input
                type="number"
                step="any"
                min="0"
                placeholder="Enter exit price"
                value={exitPrice}
                onChange={(e) => setExitPrice(e.target.value)}
              />
            </label>

            <label>
              Quantity (Units)
              <input
                type="number"
                min="0"
                step="any"
                placeholder="Enter quantity"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </label>

          </div>

          <div className="simulator-preview">

            <div>
              <span>Estimated Profit / Loss</span>
              <strong className={
                profit >= 0 ? 'profit-text' : 'loss-text'
              }>
                {validInputs
                  ? `${profit >= 0 ? '+' : '-'}$${Math.abs(profit).toFixed(2)}`
                  : '--'}
              </strong>
            </div>

            <div>
              <span>Balance After Trade</span>
              <strong>
                {validInputs
                  ? `$${(balance + profit).toFixed(2)}`
                  : '--'}
              </strong>
            </div>

          </div>

          <button
            className="execute-trade"
            onClick={executeTrade}
          >
            <Play size={17} />
            Execute Virtual Trade
          </button>

          {message && (
            <div className="simulator-message">
              {message}
            </div>
          )}

          <p className="simulator-note">
            Note: This simulator uses manually entered prices and
            a simplified P/L calculation. It does not use live
            market data, spreads, commissions, swaps, or leverage.
            All trades are virtual.
          </p>

        </section>

        <section className="trade-history">

          <div className="history-heading">
            <h2>
              <History size={21} />
              Trade History
            </h2>

            {history.length > 0 && (
              <button onClick={clearHistory}>
                <Trash2 size={16} />
                Clear History
              </button>
            )}
          </div>

          {history.length === 0 ? (

            <div className="empty-history">
              <History size={38} />
              <p>No trades yet</p>
              <span>
                Your executed virtual trades will appear here.
              </span>
            </div>

          ) : (

            <div className="history-list">

              {history.map((trade) => (

                <div className="history-item" key={trade.id}>

                  <div className="history-pair">
                    <TrendingUp size={23} />

                    <div>
                      <strong>{trade.pair}</strong>
                      <span>
                        {trade.position} · {trade.units} units
                      </span>
                      <span>
                        Entry: {trade.entry} | Exit: {trade.exit}
                      </span>
                      <span>{trade.date}</span>
                    </div>
                  </div>

                  <strong className={
                    trade.profit >= 0
                      ? 'profit-text'
                      : 'loss-text'
                  }>
                    {trade.profit >= 0 ? '+' : '-'}$
                    {Math.abs(trade.profit).toFixed(2)}
                  </strong>

                </div>

              ))}

            </div>

          )}

        </section>

      </main>
    </div>
  );
}

export default TradingSimulator;
