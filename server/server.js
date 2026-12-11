
import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { fileURLToPath } from 'node:url';

import connectDB from './config/database.js';
import authRoutes from './routes/authRoutes.js';
import journalRoutes from './routes/journal.routes.js';
import marketRoutes from './routes/market.routes.js';
import forexRoutes from './routes/forex.routes.js';
import tutorRoutes from './routes/tutor.routes.js';
import bookingRoutes from './routes/booking.routes.js';
import adminRoutes from './routes/admin.routes.js';

dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)) });

const app = express();
const allowedClientOrigins = new Set([process.env.CLIENT_URL || 'http://localhost:5173']);
if (process.env.NODE_ENV !== 'production') {
  allowedClientOrigins.add('http://localhost:5173');
  allowedClientOrigins.add('http://localhost:5175');
}

app.use(helmet());

app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedClientOrigins.has(origin)),
  credentials: true,
}));

app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());
app.use('/api/auth', authRoutes);
app.use('/api/journal', journalRoutes);
app.use('/api/market', marketRoutes);
app.use('/api/forex', forexRoutes);
app.use('/api/tutors', tutorRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/admin', adminRoutes);
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
}));

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'PipGuard API is running!',
  });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`PipGuard server running on port ${PORT}`);
  });
};

startServer().catch((error) => {
  console.error('Server startup failed:', error);
  process.exit(1);
});
