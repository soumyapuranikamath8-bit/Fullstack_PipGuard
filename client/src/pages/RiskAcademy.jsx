
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  ShieldCheck,
  TrendingUp,
  Target,
  GraduationCap,
} from 'lucide-react';

function RiskAcademy() {
  const navigate = useNavigate();

  const lessons = [
    {
      number: '01',
      title: 'Introduction to Risk Management',
      description: 'Understand trading risk and why protecting your capital matters.',
      icon: ShieldCheck,
    },
    {
      number: '02',
      title: 'Risk-to-Reward Ratio',
      description: 'Learn how to calculate and use risk-to-reward ratios.',
      icon: Target,
    },
    {
      number: '03',
      title: 'Position Sizing',
      description: 'Learn how to choose the right trade size for your account.',
      icon: TrendingUp,
    },
    {
      number: '04',
      title: 'Stop Loss and Take Profit',
      description: 'Understand how to plan your exits before entering a trade.',
      icon: BookOpen,
    },
  ];

  return (
    <div style={{
      minHeight: '100vh',
      background: '#080d18',
      color: '#f3f6fc',
      padding: '35px 7%',
      fontFamily: 'DM Sans, sans-serif',
    }}>
      <button
        onClick={() => navigate('/risk-lab')}
        style={{
          background: '#172437',
          color: 'white',
          border: '1px solid #30415a',
          padding: '10px 18px',
          borderRadius: '8px',
          cursor: 'pointer',
        }}
      >
        <ArrowLeft size={16} style={{ verticalAlign: 'middle' }} /> Back to Risk Lab
      </button>

      <div style={{ marginTop: '45px' }}>
        <GraduationCap size={45} color="#a3ff65" />

        <h1 style={{ fontSize: '42px', marginBottom: '12px' }}>
          Risk <span style={{ color: '#a3ff65' }}>Academy</span>
        </h1>

        <p style={{ color: '#9ba9bd', lineHeight: 1.8 }}>
          Build your trading knowledge through practical lessons.
          Learn to manage risk, protect capital, and trade with discipline.
        </p>
      </div>

      <h2 style={{ marginTop: '45px' }}>Your Learning Path</h2>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
        gap: '22px',
        marginTop: '25px',
      }}>
        {lessons.map((lesson) => {
          const Icon = lesson.icon;

          return (
            <div
              key={lesson.number}
              style={{
                background: '#101b2c',
                border: '1px solid #26364b',
                borderRadius: '15px',
                padding: '25px',
              }}
            >
              <Icon size={30} color="#a3ff65" />

              <p style={{ color: '#a3ff65', fontWeight: 'bold' }}>
                LESSON {lesson.number}
              </p>

              <h3>{lesson.title}</h3>

              <p style={{
                color: '#9ba9bd',
                lineHeight: 1.7,
                fontSize: '16px',
              }}>
                {lesson.description}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default RiskAcademy;
