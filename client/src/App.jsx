import { lazy, Suspense } from 'react';
import RiskAcademy from './pages/RiskAcademy';
import { Routes, Route, Navigate } from 'react-router-dom';

import Login from './pages/Login';
import RiskLab from './pages/RiskLab';
import PositionSizeCalculator from './pages/PositionSizeCalculator';
import RiskAnalyzer from './pages/RiskAnalyzer';
import TradingSimulator from './pages/TradingSimulator';
const TradingJournal = lazy(() => import('./pages/TradingJournal.jsx'));
const TradingCharts = lazy(() => import('./pages/TradingCharts.jsx'));
const ForexCharts = lazy(() => import('./pages/ForexCharts.jsx'));
const TutorsHub = lazy(() => import('./pages/TutorsHub.jsx'));
const TutorDetails = lazy(() => import('./pages/TutorDetails.jsx'));
const TutorBookingConfirmation = lazy(() => import('./pages/TutorBookingConfirmation.jsx'));
const MyTutorBookings = lazy(() => import('./pages/MyTutorBookings.jsx'));

import Dashboard from './Dashboard';
import ProtectedRoute from './components/ProtectedRoute';

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<Dashboard />} />
        
        <Route path="/risk-lab" element={<RiskLab />} />
        <Route path="/risk-academy" element={<RiskAcademy />} />

        <Route
          path="/position-size-calculator"
          element={<PositionSizeCalculator />}
        />

        <Route
          path="/risk-analyzer"
          element={<RiskAnalyzer />}
        />

        <Route
          path="/trading-simulator"
          element={<TradingSimulator />}
        />

        <Route
          path="/live-trading"
          element={
            <Suspense fallback={<div className="loading-screen">Loading Live Trading...</div>}>
              <ForexCharts liveTradingMode />
            </Suspense>
          }
        />

        <Route
          path="/trading-journal"
          element={
            <Suspense fallback={<div className="loading-screen">Loading trading journal…</div>}>
              <TradingJournal />
            </Suspense>
          }
        />

        <Route
          path="/trading-charts"
          element={
            <Suspense fallback={<div className="loading-screen">Loading trading charts…</div>}>
              <TradingCharts />
            </Suspense>
          }
        />

        <Route
          path="/forex-charts"
          element={
            <Suspense fallback={<div className="loading-screen">Loading Forex charts...</div>}>
              <ForexCharts />
            </Suspense>
          }
        />

        <Route
          path="/tutors"
          element={
            <Suspense fallback={<div className="loading-screen">Loading trading tutors…</div>}>
              <TutorsHub />
            </Suspense>
          }
        />
        <Route
          path="/tutors/:id"
          element={
            <Suspense fallback={<div className="loading-screen">Loading tutor profile…</div>}>
              <TutorDetails />
            </Suspense>
          }
        />
        <Route
          path="/tutor-bookings"
          element={
            <Suspense fallback={<div className="loading-screen">Loading your sessions…</div>}>
              <MyTutorBookings />
            </Suspense>
          }
        />
        <Route
          path="/tutor-bookings/:id/confirmation"
          element={
            <Suspense fallback={<div className="loading-screen">Loading booking confirmation…</div>}>
              <TutorBookingConfirmation />
            </Suspense>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default App;
