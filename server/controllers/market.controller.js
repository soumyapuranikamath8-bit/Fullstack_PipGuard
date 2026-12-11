import { z } from 'zod';

import WatchlistItem from '../models/WatchlistItem.js';
import {
  getIndianStockSeries,
  MarketDataError,
  micCodeForExchange,
  searchIndianStocks,
} from '../services/twelveData.service.js';

const exchangeSchema = z.enum(['NSE', 'BSE']);

export const watchlistItemSchema = z
  .object({
    symbol: z.string().trim().min(1).max(24).regex(/^[A-Za-z0-9&._-]+$/).transform((value) => value.toUpperCase()),
    name: z.string().trim().min(1).max(160),
    exchange: exchangeSchema,
    micCode: z.enum(['XNSE', 'XBOM']),
    currency: z.string().trim().length(3).default('INR'),
  })
  .strict()
  .refine((item) => item.micCode === micCodeForExchange(item.exchange), {
    path: ['micCode'],
    message: 'Exchange and MIC code do not match.',
  });

const sendMarketError = (res, error) => {
  if (error instanceof MarketDataError) {
    return res.status(error.status).json({
      success: false,
      code: error.code,
      message: error.message,
    });
  }

  console.error('Market data controller error:', error);
  return res.status(500).json({ success: false, message: 'Unable to complete the market-data request.' });
};

export const searchStocks = async (req, res) => {
  const parsed = z.object({
    q: z.string().trim().min(2).max(80),
    exchange: exchangeSchema.default('NSE'),
  }).safeParse(req.query);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: 'Enter at least two characters and choose a supported exchange.',
    });
  }

  try {
    const results = await searchIndianStocks(parsed.data.q, parsed.data.exchange);
    return res.status(200).json({ success: true, results, dataStatus: 'eod', source: 'Twelve Data' });
  } catch (error) {
    return sendMarketError(res, error);
  }
};

export const getStockSeries = async (req, res) => {
  const parsed = z.object({
    symbol: z.string().trim().min(1).max(24).regex(/^[A-Za-z0-9&._-]+$/).transform((value) => value.toUpperCase()),
    exchange: exchangeSchema,
  }).safeParse(req.query);

  if (!parsed.success) {
    return res.status(400).json({ success: false, message: 'Provide a valid NSE or BSE stock symbol.' });
  }

  try {
    const series = await getIndianStockSeries(parsed.data.symbol, parsed.data.exchange);
    return res.status(200).json({ success: true, ...series });
  } catch (error) {
    return sendMarketError(res, error);
  }
};

export const getWatchlist = async (req, res) => {
  try {
    const items = await WatchlistItem.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json({ success: true, items });
  } catch (error) {
    return sendMarketError(res, error);
  }
};

export const addWatchlistItem = async (req, res) => {
  try {
    const item = await WatchlistItem.create({
      ...req.validatedBody,
      user: req.user._id,
    });
    return res.status(201).json({ success: true, item });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'This stock is already in your watchlist.' });
    }
    return sendMarketError(res, error);
  }
};

export const removeWatchlistItem = async (req, res) => {
  const parsed = z.object({
    micCode: z.enum(['XNSE', 'XBOM']),
    symbol: z.string().min(1).max(24).regex(/^[A-Za-z0-9&._-]+$/),
  }).safeParse(req.params);

  if (!parsed.success) {
    return res.status(400).json({ success: false, message: 'Invalid watchlist stock.' });
  }

  try {
    const item = await WatchlistItem.findOneAndDelete({
      user: req.user._id,
      micCode: parsed.data.micCode,
      symbol: parsed.data.symbol.toUpperCase(),
    });

    if (!item) {
      return res.status(404).json({ success: false, message: 'Watchlist stock not found.' });
    }

    return res.status(200).json({ success: true, message: 'Stock removed from watchlist.' });
  } catch (error) {
    return sendMarketError(res, error);
  }
};
