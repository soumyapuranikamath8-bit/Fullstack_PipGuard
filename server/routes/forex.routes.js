import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';

import authMiddleware from '../middleware/authMiddleware.js';
import validate from '../middleware/validate.js';
import {
  addForexWatchlistItem,
  getForexChart,
  getForexPairQuotes,
  getForexWatchlist,
  getForexWatchlistQuotes,
  removeForexWatchlistItem,
} from '../controllers/forex.controller.js';
import { FOREX_PAIRS } from '../services/twelveData.service.js';

const router = express.Router();
const watchlistItemSchema = z.object({ pair: z.enum(FOREX_PAIRS) }).strict();
const forexDataLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({
    success: false,
    code: 'FOREX_REQUEST_LIMIT',
    message: 'Too many Forex data requests. Please try again shortly.',
  }),
});

router.use(authMiddleware);
router.get('/series', forexDataLimiter, getForexChart);
router.get('/quotes', forexDataLimiter, getForexPairQuotes);
router.get('/watchlist', getForexWatchlist);
router.get('/watchlist/quotes', forexDataLimiter, getForexWatchlistQuotes);
router.post('/watchlist', validate(watchlistItemSchema), addForexWatchlistItem);
router.delete('/watchlist/:base/:quote', removeForexWatchlistItem);

export default router;
