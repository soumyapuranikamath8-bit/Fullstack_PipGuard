
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Calculator, ShieldCheck } from 'lucide-react';
import './PositionSizeCalculator.css';

function PositionSizeCalculator() {
  const navigate = useNavigate();

  const [balance, setBalance] = useState(1000);
  const [risk, setRisk] = useState(1);
  const [pair, setPair] = useState('EUR/USD');
  const [direction, setDirection] = useState('Buy');
  const [entry, setEntry] = useState('1.08500');
  const [stop, setStop] = useState('1.08300');
  const [pipValue, setPipValue] = useState(10);

  const pipSize = pair.includes('JPY') ? 0.01 : 0.0001;
  const entryNumber = Number(entry);
  const stopNumber = Number(stop);

  const stopPips =
    entryNumber > 0 && stopNumber > 0
      ? Math.abs(entryNumber - stopNumber) / pipSize
      : 0;

  const riskAmount = balance * risk / 100;

  const validDirection =
    direction === 'Buy'
      ? stopNumber < entryNumber
      : stopNumber > entryNumber;

  const lotSize =
    stopPips > 0 && validDirection && pipValue > 0
      ? riskAmount / (stopPips * pipValue)
      : 0;

  return (
    <div className="position-page">
      <header className="position-header">
        <div className="position-logo">
          <ShieldCheck size={27} />
          PIPGUARD
        </div>
        <button onClick={() => navigate('/risk-lab')}>
          <ArrowLeft size={17} /> Back to Risk Lab
        </button>
      </header>

      <main className="position-container">
        <div className="position-heading">
          <span>FOREX RISK MANAGEMENT TOOL</span>
          <h1>Position Size Calculator</h1>
          <p>Calculate your trade size and understand your potential risk before entering a practice trade.</p>
        </div>

        <section className="position-card">
          <h2><Calculator size={23} /> Trade Information</h2>

          <div className="position-fields">
            <label>
              Account Balance (USD)
              <input type="number" min="0" value={balance}
                onChange={e => setBalance(Math.max(0, Number(e.target.value)))} />
            </label>

            <label>
              Risk Percentage (%)
              <input type="number" min="0" max="100" step="0.1" value={risk}
                onChange={e => setRisk(Math.min(100, Math.max(0, Number(e.target.value))))} />
            </label>

            <label>
              Currency Pair
              <select value={pair} onChange={e => setPair(e.target.value)}>
                <option>EUR/USD</option>
                <option>GBP/USD</option>
                <option>AUD/USD</option>
                <option>USD/JPY</option>
                <option>EUR/JPY</option>
                <option>GBP/JPY</option>
              </select>
            </label>

            <label>
              Trade Direction
              <select value={direction} onChange={e => setDirection(e.target.value)}>
                <option value="Buy">Buy / Long</option>
                <option value="Sell">Sell / Short</option>
              </select>
            </label>

            <label>
              Entry Price
              <input type="number" step="0.00001" value={entry}
                onChange={e => setEntry(e.target.value)} />
            </label>

            <label>
              Stop-Loss Price
              <input type="number" step="0.00001" value={stop}
                onChange={e => setStop(e.target.value)} />
            </label>

            <label>
              Pip Value Per Standard Lot (USD)
              <input type="number" min="0" step="0.1" value={pipValue}
                onChange={e => setPipValue(Math.max(0, Number(e.target.value)))} />
            </label>
          </div>

          <div className="position-results">
            <div>
              <span>MAXIMUM RISK</span>
              <h3>${riskAmount.toFixed(2)}</h3>
            </div>
            <div>
              <span>STOP-LOSS DISTANCE</span>
              <h3>{stopPips.toFixed(1)} pips</h3>
            </div>
            <div>
              <span>POSITION SIZE</span>
              <h3>{lotSize.toFixed(2)} lots</h3>
            </div>
          </div>

          {stopPips > 0 && !validDirection && (
            <p className="position-warning">
              Your stop-loss must be below entry for Buy and above entry for Sell.
            </p>
          )}

          <p className="position-note">
            <ShieldCheck size={17} />
            Educational estimate only. Check the actual pip value for your pair and account currency. This calculator does not execute trades.
          </p>
        </section>
      </main>
    </div>
  );
}

export default PositionSizeCalculator;
