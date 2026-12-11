import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ShieldCheck,
  Activity,
  TrendingUp,
  TrendingDown,
  Target,
  AlertTriangle,
} from 'lucide-react';
import './RiskAnalyzer.css';

function RiskAnalyzer() {
  const navigate = useNavigate();

  const [balance, setBalance] = useState(1000);
  const [riskAmount, setRiskAmount] = useState(10);
  const [rewardAmount, setRewardAmount] = useState(30);

  const riskPercent =
    balance > 0 ? (riskAmount / balance) * 100 : 0;

  const rewardRatio =
    riskAmount > 0 ? rewardAmount / riskAmount : 0;

  const validInputs =
    balance > 0 && riskAmount > 0 && rewardAmount > 0;

  let riskLevel = 'Low Risk';
  let riskMessage = 'Your planned account risk is relatively low.';

  if (riskPercent > 5) {
    riskLevel = 'High Risk';
    riskMessage = 'Your planned loss is high compared with your account balance.';
  } else if (riskPercent > 2) {
    riskLevel = 'Moderate Risk';
    riskMessage = 'Consider whether this level of risk fits your trading plan.';
  }

  const reset = () => {
    setBalance(1000);
    setRiskAmount(10);
    setRewardAmount(30);
  };

  return (
    <div className="analyzer-page">
      <header className="analyzer-header">
        <div className="analyzer-logo">
          <ShieldCheck size={27} />
          PIPGUARD
        </div>

        <button onClick={() => navigate('/risk-lab')}>
          <ArrowLeft size={17} /> Back to Risk Lab
        </button>
      </header>

      <main className="analyzer-container">
        <section className="analyzer-hero">
          <span>SMART TRADE ANALYSIS</span>
          <h1>Risk Analyzer</h1>
          <p>
            Understand your potential loss, expected reward
            and risk-to-reward ratio before a practice trade.
          </p>
        </section>

        <section className="analyzer-card">
          <h2><Activity /> Enter Your Trade Details</h2>

          <div className="analyzer-fields">
            <label>
              Account Balance (USD)
              <input
                type="number"
                min="0"
                value={balance}
                onChange={(e) => setBalance(Math.max(0, Number(e.target.value)))}
              />
            </label>

            <label>
              Potential Loss / Risk (USD)
              <input
                type="number"
                min="0"
                value={riskAmount}
                onChange={(e) => setRiskAmount(Math.max(0, Number(e.target.value)))}
              />
            </label>

            <label>
              Potential Profit / Reward (USD)
              <input
                type="number"
                min="0"
                value={rewardAmount}
                onChange={(e) => setRewardAmount(Math.max(0, Number(e.target.value)))}
              />
            </label>
          </div>

          <div className="analyzer-results">
            <div className="analyzer-result">
              <TrendingDown />
              <span>Potential Loss</span>
              <h3>${riskAmount.toFixed(2)}</h3>
            </div>

            <div className="analyzer-result">
              <TrendingUp />
              <span>Potential Profit</span>
              <h3>${rewardAmount.toFixed(2)}</h3>
            </div>

            <div className="analyzer-result">
              <Target />
              <span>Risk-to-Reward</span>
              <h3>
                {validInputs ? `1 : ${rewardRatio.toFixed(2)}` : '--'}
              </h3>
            </div>
          </div>

          <div className="risk-assessment">
            <h3>Account Risk Assessment</h3>

            <div className="risk-percentage">
              {riskPercent.toFixed(2)}%
            </div>

            <div className="risk-progress">
              <div
                className="risk-progress-fill"
                style={{
                  width: `${Math.min(riskPercent / 10 * 100, 100)}%`,
                }}
              />
            </div>

            <div className="risk-status">
              {riskPercent > 5 ? (
                <AlertTriangle />
              ) : (
                <ShieldCheck />
              )}
              <div>
                <strong>
                  {validInputs ? riskLevel : 'Enter valid values'}
                </strong>
                <p>
                  {validInputs
                    ? riskMessage
                    : 'Enter a positive balance, risk and reward amount.'}
                </p>
              </div>
            </div>
          </div>

          <button className="analyzer-reset" onClick={reset}>
            Reset Analysis
          </button>

          <p className="analyzer-note">
            Educational analysis only. Risk categories are illustrative,
            not guarantees of safety or profitability. This tool does
            not execute trades.
          </p>
        </section>
      </main>
    </div>
  );
}

export default RiskAnalyzer;
