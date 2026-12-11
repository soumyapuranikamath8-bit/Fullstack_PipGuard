
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Calculator,
  Target,
  TrendingUp,
  Activity,
  ArrowUpRight,
  Sparkles,
  BookOpen,
  NotebookPen,
  LineChart,
  GraduationCap,
} from 'lucide-react';

function Dashboard() {
  const navigate = useNavigate();

  const tools = [
    {
      title: 'Risk Lab',
      description: 'Learn risk management and improve your trading discipline.',
      icon: ShieldCheck,
      path: '/risk-lab',
    },
    {
      title: 'Position Size Calculator',
      description: 'Calculate the correct position size for every trade.',
      icon: Calculator,
      path: '/position-size-calculator',
    },
    {
      title: 'Risk Analyzer',
      description: 'Analyze your trading risk before entering the market.',
      icon: Target,
      path: '/risk-analyzer',
    },
    {
      title: 'Trading Simulator',
      description: 'Practice trading strategies using virtual money.',
      icon: TrendingUp,
      path: '/trading-simulator',
    },
    {
      title: 'Trading Journal',
      description: 'Record trades and measure your performance after charges.',
      icon: NotebookPen,
      path: '/trading-journal',
    },
    {
      title: 'Trading Charts',
      description: 'Explore NSE and BSE daily candles using licensed market data.',
      icon: LineChart,
      path: '/trading-charts',
    },
    {
      title: 'Live Trade',
      description: 'View provider prices and place virtual Forex trades with stop-loss and take-profit levels.',
      icon: LineChart,
      path: '/forex-charts',
    },
    {
      title: 'Trading Tutors',
      description: 'Discover experienced trading tutors and book a learning session.',
      icon: GraduationCap,
      path: '/tutors',
    },
  ];

  const openTool = (tool) => {
    console.log('Opening:', tool.title, tool.path);
    navigate(tool.path);
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#080d18',
        color: '#f3f6fc',
        fontFamily: 'DM Sans, sans-serif',
      }}
    >
      <header
        style={{
          padding: '20px 7%',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: '#0c1422',
          borderBottom: '1px solid #202b3b',
        }}
      >
        <h2 style={{ color: '#a3ff65', margin: 0 }}>
          <ShieldCheck size={25} style={{ verticalAlign: 'middle' }} />
          {' '}PipGuard
        </h2>

        <button
          onClick={() => navigate('/login')}
          style={{
            padding: '10px 20px',
            border: '1px solid #30415a',
            borderRadius: '8px',
            background: '#172437',
            color: 'white',
            cursor: 'pointer',
            fontWeight: '600',
          }}
        >
          Logout
        </button>
      </header>

      <main
        style={{
          width: '86%',
          maxWidth: '1150px',
          margin: '65px auto',
        }}
      >
        <div style={{ marginBottom: '45px' }}>
          <span
            style={{
              color: '#a3ff65',
              letterSpacing: '3px',
              fontSize: '14px',
              fontWeight: 'bold',
            }}
          >
            <Sparkles size={14} style={{ verticalAlign: 'middle' }} />
            {' '}YOUR TRADING COMPANION
          </span>

          <h1
            style={{
              fontSize: 'clamp(34px, 5.5vw, 50px)',
              marginBottom: '12px',
            }}
          >
            Welcome to <span style={{ color: '#a3ff65' }}>PipGuard</span>
          </h1>

          <p
            style={{
              color: '#9ba9bd',
              lineHeight: 1.7,
              maxWidth: '650px',
            }}
          >
            Trade smarter, manage your risks, and build confidence.
            Everything you need to become a disciplined trader
            is right here.
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '25px',
          }}
        >
          <Activity color="#a3ff65" size={24} />
          <h2 style={{ margin: 0 }}>Your Trading Tools</h2>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: '22px',
          }}
        >
          {tools.map((tool) => {
            const Icon = tool.icon;

            return (
              <button
                key={tool.title}
                type="button"
                onClick={() => openTool(tool)}
                style={{
                  padding: '28px',
                  background: '#101b2c',
                  border: '1px solid #26364b',
                  borderRadius: '16px',
                  cursor: 'pointer',
                  transition: '0.2s',
                  color: '#f3f6fc',
                  textAlign: 'left',
                  fontFamily: 'inherit',
                  width: '100%',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#a3ff65';
                  e.currentTarget.style.transform = 'translateY(-4px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = '#26364b';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                <Icon
                  size={30}
                  color="#a3ff65"
                  style={{ marginBottom: '18px' }}
                />

                <h3 style={{ marginBottom: '12px' }}>
                  {tool.title}
                </h3>

                <p
                  style={{
                    color: '#9ba9bd',
                    lineHeight: 1.7,
                    fontSize: '16px',
                    minHeight: '48px',
                  }}
                >
                  {tool.description}
                </p>

                <span
                  style={{
                    color: '#a3ff65',
                    fontWeight: 'bold',
                    fontSize: '16px',
                  }}
                >
                  Explore Tool{' '}
                  <ArrowUpRight
                    size={16}
                    style={{ verticalAlign: 'middle' }}
                  />
                </span>
              </button>
            );
          })}
        </div>

        <div
          style={{
            marginTop: '40px',
            padding: '25px',
            background: '#101b2c',
            border: '1px solid #26364b',
            borderRadius: '15px',
            display: 'flex',
            gap: '15px',
            alignItems: 'center',
          }}
        >
          <BookOpen color="#a3ff65" size={28} />

          <div>
            <h3 style={{ margin: '0 0 8px' }}>
              Learn. Practice. Improve.
            </h3>

            <p
              style={{
                color: '#9ba9bd',
                margin: 0,
                fontSize: '16px',
              }}
            >
              Develop better trading habits with PipGuard.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

export default Dashboard;
