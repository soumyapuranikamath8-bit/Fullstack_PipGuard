
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Calculator,
  Target,
  TrendingUp,
  Activity,
  BookOpen,
  ArrowUpRight,
  Sparkles,
} from 'lucide-react';
import './RiskLab.css';

function RiskLab() {
  const navigate = useNavigate();

  const handleKeyNavigation = (e, path) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      navigate(path);
    }
  };

  return (
    <div className="risk-lab">
      <header className="lab-header">
        <div className="lab-brand">
          <ShieldCheck size={28} />
          <span>PIP<span>GUARD</span></span>
        </div>

        <div className="lab-status">
          <span className="status-dot"></span>
          RISK MANAGEMENT LAB
        </div>
      </header>

      <main className="lab-content">
        <section className="lab-hero">
          <div className="hero-tag">
            <Sparkles size={15} /> YOUR TRADING COMMAND CENTER
          </div>

          <h1>
            Master Your Risk.
            <br />
            <span>Protect Your Capital.</span>
          </h1>

          <p>
            Smart traders don't just think about profits.
            They know exactly how much they can afford to lose.
            Start building that discipline here.
          </p>

          <div className="hero-stats">
            <div><ShieldCheck /><span>Capital protection</span></div>
            <div><Target /><span>Smart calculations</span></div>
            <div><Activity /><span>Practice mode</span></div>
          </div>
        </section>

        <section className="lab-section-heading">
          <div>
            <span className="section-eyebrow">YOUR TOOLKIT</span>
            <h2>Explore your risk tools</h2>
            <p>Everything you need to make informed risk decisions.</p>
          </div>
        </section>

        <section className="tool-grid">

          {/* Position Size Calculator */}
          <div
            className="tool-card featured-tool"
            onClick={() => navigate('/position-size-calculator')}
            onKeyDown={(e) =>
              handleKeyNavigation(e, '/position-size-calculator')
            }
            role="button"
            tabIndex={0}
            style={{ cursor: 'pointer' }}
          >
            <div className="tool-icon">
              <Calculator />
            </div>

            <span className="tool-label">01 · CALCULATOR</span>
            <h3>Position Size Calculator</h3>

            <p>
              Calculate your position size using your account
              balance and risk limit.
            </p>

            <span className="tool-link">
              OPEN CALCULATOR <ArrowUpRight />
            </span>
          </div>

          {/* Risk Analyzer */}
          <div
            className="tool-card"
            onClick={() => navigate('/risk-analyzer')}
            onKeyDown={(e) =>
              handleKeyNavigation(e, '/risk-analyzer')
            }
            role="button"
            tabIndex={0}
            style={{ cursor: 'pointer' }}
          >
            <div className="tool-icon">
              <ShieldCheck />
            </div>

            <span className="tool-label">02 · ANALYSIS</span>
            <h3>Risk Analyzer</h3>

            <p>
              Understand risk-to-reward ratios, exposure
              and potential losses.
            </p>

            <span className="tool-link">
              OPEN ANALYZER <ArrowUpRight />
            </span>
          </div>

          {/* Trading Simulator */}
          <div
            className="tool-card"
            onClick={() => navigate('/trading-simulator')}
            onKeyDown={(e) =>
              handleKeyNavigation(e, '/trading-simulator')
            }
            role="button"
            tabIndex={0}
            style={{ cursor: 'pointer' }}
          >
            <div className="tool-icon">
              <TrendingUp />
            </div>

            <span className="tool-label">03 · SIMULATION</span>
            <h3>Trading Simulator</h3>

            <p>
              Practice trading decisions without using real money.
            </p>

            <span className="tool-link">
              OPEN SIMULATOR <ArrowUpRight />
            </span>
          </div>

          {/* Risk Academy */}
          <div
            className="tool-card"
            onClick={() => navigate('/risk-academy')}
            onKeyDown={(e) =>
              handleKeyNavigation(e, '/risk-academy')
            }
            role="button"
            tabIndex={0}
            style={{ cursor: 'pointer' }}
          >
            <div className="tool-icon">
              <BookOpen />
            </div>

            <span className="tool-label">04 · LEARNING</span>
            <h3>Risk Academy</h3>

            <p>
              Learn position sizing, stop losses and capital protection.
            </p>

            <span className="tool-link">
              OPEN ACADEMY <ArrowUpRight />
            </span>
          </div>

        </section>

        <section className="calculator-section">
          <div className="calculator-intro">
            <span className="section-eyebrow">PRECISION TOOL</span>
            <h2>Position Size Calculator</h2>
            <p>Plan your risk before entering a practice trade.</p>
          </div>

          <div className="calculator-card">
            <div className="calculator-title">
              <div className="tool-icon">
                <Calculator />
              </div>

              <div>
                <h3>Trade Setup</h3>
                <p>Educational risk calculation · USD account</p>
              </div>
            </div>

            <p>
              Open the dedicated Position Size Calculator page
              to enter your trade details and calculate your risk.
            </p>

            <button
              onClick={() =>
                navigate('/position-size-calculator')
              }
            >
              Open Position Size Calculator <ArrowUpRight size={18} />
            </button>
          </div>
        </section>

        <section className="challenge-card">
          <div>
            <span className="section-eyebrow">YOUR FIRST CHALLENGE</span>
            <h2>Think like a risk manager.</h2>

            <p>
              You have a $1,000 account. Can you keep your planned
              loss within 1%?
            </p>
          </div>

          <div className="challenge-icon">
            <Target size={54} />
          </div>
        </section>

        <footer className="lab-footer">
          <ShieldCheck size={18} />
          <span>
            PIPGUARD · LEARN SMART. MANAGE RISK. TRADE RESPONSIBLY.
          </span>
        </footer>
      </main>
    </div>
  );
}

export default RiskLab;
