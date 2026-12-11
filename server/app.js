import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';

import connectDB from './config/database.js';
import authRoutes from './routes/authRoutes.js';
import journalRoutes from './routes/journal.routes.js';
import marketRoutes from './routes/market.routes.js';
import forexRoutes from './routes/forex.routes.js';
import tutorRoutes from './routes/tutor.routes.js';
import bookingRoutes from './routes/booking.routes.js';
import adminRoutes from './routes/admin.routes.js';

const app = express();

if (process.env.VERCEL) {
  app.set('trust proxy', 1);
}

app.use(helmet({
  crossOriginOpenerPolicy: {
    policy: 'same-origin-allow-popups',
  },
}));

const configuredClientOrigins = [process.env.CLIENT_URL, process.env.CLIENT_URLS]
  .flatMap((origins) => (origins || '').split(','))
  .map((origin) => origin.trim())
  .filter(Boolean);
const allowedClientOrigins = new Set(configuredClientOrigins);

if (process.env.NODE_ENV !== 'production') {
  allowedClientOrigins.add('http://localhost:5173');
  allowedClientOrigins.add('http://localhost:5175');
}

app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedClientOrigins.has(origin)),
  credentials: true,
}));

app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
}));

app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to PipGuard Backend!',
  });
});

app.use('/api', async (_req, res, next) => {
  try {
    await connectDB();
    return next();
  } catch (error) {
    console.error('MongoDB connection failed for API request:', error.name);
    return res.status(503).json({
      success: false,
      message: 'The database is temporarily unavailable.',
    });
  }
});

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'PipGuard API is running!',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/journal', journalRoutes);
app.use('/api/market', marketRoutes);
app.use('/api/forex', forexRoutes);
app.use('/api/tutors', tutorRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/admin', adminRoutes);

app.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Route not found.' });
});

app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);

  console.error('PipGuard request failed:', error.name || 'Error');
  return res.status(500).json({
    success: false,
    message: 'Unable to complete the request.',
  });
});

export default app;
