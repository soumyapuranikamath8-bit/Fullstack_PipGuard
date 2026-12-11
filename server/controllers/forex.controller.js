import { z } from 'zod';

import ForexWatchlistItem from '../models/ForexWatchlistItem.js';
import {
  FOREX_INTERVALS,
  FOREX_PAIRS,
  getForexQuotes,
  getForexSeries,
  MarketDataError,
} from '../services/twelveData.service.js';

const pairSchema = z.enum(FOREX_PAIRS);
const pairParamsSchema = z.object({
  base: z.string().length(3).toUpperCase(),
  quote: z.string().length(3).toUpperCase(),
});

const sendForexError = (res, error) => {
  if (error instanceof MarketDataError) {
    return res.status(error.status).json({
      success: false,
      code: error.code,
      message: error.message,
    });
  }

  console.error('Forex controller error:', error);
  return res.status(500).json({ success: false, message: 'Unable to complete the Forex request.' });
};

export const getForexChart = async (req, res) => {
  const parsed = z.object({
    pair: pairSchema,
    interval: z.enum(FOREX_INTERVALS).default('15min'),
  }).safeParse(req.query);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: 'Provide a supported Forex pair and interval.',
    });
  }

  try {
    const series = await getForexSeries(parsed.data.pair, parsed.data.interval);
    return res.status(200).json({ success: true, ...series });
  } catch (error) {
    return sendForexError(res, error);
  }
};

export const getForexPairQuotes = async (req, res) => {
  const parsed = z.object({ pairs: z.string().min(1).max(100) }).strict().safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: 'Provide one or more supported Forex pairs.' });
  }

  const pairs = [...new Set(parsed.data.pairs.split(','))];
  if (pairs.length > FOREX_PAIRS.length || pairs.some((pair) => !FOREX_PAIRS.includes(pair))) {
    return res.status(400).json({ success: false, message: 'Choose only supported Forex pairs.' });
  }

  try {
    const result = await getForexQuotes(pairs);
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    return sendForexError(res, error);
  }
};

export const getForexWatchlist = async (req, res) => {
  try {
    const items = await ForexWatchlistItem.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json({ success: true, items });
  } catch (error) {
    return sendForexError(res, error);
  }
};

export const getForexWatchlistQuotes = async (req, res) => {
  try {
    const items = await ForexWatchlistItem.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    const result = await getForexQuotes(items.map((item) => item.pair));
    const quotesByPair = new Map(result.quotes.map((item) => [item.pair, item]));

    return res.status(200).json({
      success: true,
      items: items.map((item) => ({
        ...item,
        quote: quotesByPair.get(item.pair)?.quote || null,
        priceError: quotesByPair.get(item.pair)?.priceError || null,
      })),
      dataStatus: result.dataStatus,
      source: result.source,
    });
  } catch (error) {
    return sendForexError(res, error);
  }
};

export const addForexWatchlistItem = async (req, res) => {
  try {
    const item = await ForexWatchlistItem.create({
      pair: req.validatedBody.pair,
      user: req.user._id,
    });
    return res.status(201).json({ success: true, item });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'This pair is already in your Forex watchlist.' });
    }
    return sendForexError(res, error);
  }
};

export const removeForexWatchlistItem = async (req, res) => {
  const parsed = pairParamsSchema.safeParse(req.params);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: 'Provide a valid Forex pair.' });
  }

  const pair = `${parsed.data.base}/${parsed.data.quote}`;
  if (!FOREX_PAIRS.includes(pair)) {
    return res.status(400).json({ success: false, message: 'Choose one of the supported Forex pairs.' });
  }

  try {
    const item = await ForexWatchlistItem.findOneAndDelete({
      user: req.user._id,
      pair,
    });
    if (!item) {
      return res.status(404).json({ success: false, message: 'Forex watchlist pair not found.' });
    }
    return res.status(200).json({ success: true, message: 'Forex pair removed from your watchlist.' });
  } catch (error) {
    return sendForexError(res, error);
  }
};
