import express from 'express';

import authMiddleware from '../middleware/authMiddleware.js';
import validate from '../middleware/validate.js';
import {
  addWatchlistItem,
  getStockSeries,
  getWatchlist,
  removeWatchlistItem,
  searchStocks,
  watchlistItemSchema,
} from '../controllers/market.controller.js';

const router = express.Router();

router.use(authMiddleware);
router.get('/search', searchStocks);
router.get('/series', getStockSeries);
router.get('/watchlist', getWatchlist);
router.post('/watchlist', validate(watchlistItemSchema), addWatchlistItem);
router.delete('/watchlist/:micCode/:symbol', removeWatchlistItem);

export default router;
