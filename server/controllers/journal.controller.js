import mongoose from 'mongoose';
import { z } from 'zod';

import JournalEntry from '../models/JournalEntry.js';
import { calculateTrade } from '../services/journalCalculations.js';
import { FOREX_PAIRS } from '../services/twelveData.service.js';

const isValidDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const dateField = z.string().refine(isValidDate, 'Enter a valid calendar date.');
const forexPracticeTradeSchema = z
  .object({
    tradeId: z.string().trim().min(1).max(100),
    pair: z.enum(FOREX_PAIRS),
    side: z.enum(['buy', 'sell']),
    units: z.number().positive().max(1_000_000),
    entryPrice: z.number().positive().max(1_000_000_000),
    exitPrice: z.number().positive().max(1_000_000_000),
    openedAt: z.string().datetime(),
    closedAt: z.string().datetime(),
  })
  .strict()
  .refine((trade) => Date.parse(trade.closedAt) >= Date.parse(trade.openedAt), {
    path: ['closedAt'],
    message: 'Close time cannot be before entry time.',
  });

export const forexPracticeSyncSchema = z
  .object({
    trades: z.array(forexPracticeTradeSchema).min(1).max(20),
  })
  .strict()
  .superRefine(({ trades }, context) => {
    const seenIds = new Set();
    trades.forEach((trade, index) => {
      if (seenIds.has(trade.tradeId)) {
        context.addIssue({
          code: 'custom',
          path: ['trades', index, 'tradeId'],
          message: 'Each trade may only appear once per sync request.',
        });
      }
      seenIds.add(trade.tradeId);
    });
  });

export const journalEntrySchema = z
  .object({
    stockName: z.string().trim().min(1).max(120),
    symbol: z.string().trim().min(1).max(24).transform((value) => value.toUpperCase()),
    buyPrice: z.number().positive().max(1_000_000_000),
    sellPrice: z.number().positive().max(1_000_000_000),
    quantity: z.number().positive().max(1_000_000_000),
    buyDate: dateField,
    sellDate: dateField,
    tradeType: z.enum(['Intraday', 'Swing', 'Positional']),
    strategy: z.string().trim().min(1).max(120),
    entryReason: z.string().trim().min(1).max(2000),
    exitReason: z.string().trim().min(1).max(2000),
    stopLoss: z.number().nonnegative().nullable(),
    targetPrice: z.number().nonnegative().nullable(),
    charges: z.number().nonnegative().max(1_000_000_000),
    notes: z.string().max(5000).optional().default(''),
  })
  .strict()
  .refine((entry) => entry.sellDate >= entry.buyDate, {
    path: ['sellDate'],
    message: 'Sell date cannot be before buy date.',
  });

const toEntryRecord = (userId, entry) => ({
  ...entry,
  buyDate: new Date(`${entry.buyDate}T00:00:00.000Z`),
  sellDate: new Date(`${entry.sellDate}T00:00:00.000Z`),
  user: userId,
  assetClass: entry.assetClass || 'Equity',
  currency: entry.currency || 'INR',
  side: entry.side || null,
  source: entry.source || 'manual',
  sourceTradeId: entry.sourceTradeId || null,
  ...calculateTrade(entry),
});

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const parseQueryDate = (value, endOfDay = false) => {
  if (!isValidDate(value)) return null;

  const date = new Date(`${value}T00:00:00.000Z`);
  if (endOfDay) date.setUTCDate(date.getUTCDate() + 1);
  return date;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const summarizeEntries = (entries) => {
  const summary = {
    totalTrades: entries.length,
    winningTrades: 0,
    losingTrades: 0,
    breakevenTrades: 0,
    winRate: 0,
    totalProfitLoss: 0,
    totalInvestment: 0,
    totalSellingAmount: 0,
    profitLossByCurrency: [],
  };
  const monthly = new Map();
  const currencyTotals = new Map();

  for (const entry of entries) {
    if (entry.netProfitLoss > 0) summary.winningTrades += 1;
    else if (entry.netProfitLoss < 0) summary.losingTrades += 1;
    else summary.breakevenTrades += 1;

    const currency = entry.currency || 'INR';
    currencyTotals.set(currency, (currencyTotals.get(currency) || 0) + entry.netProfitLoss);

    if (currency === 'INR') {
      summary.totalProfitLoss += entry.netProfitLoss;
      summary.totalInvestment += entry.investmentAmount;
      summary.totalSellingAmount += entry.sellingAmount;

      const monthKey = entry.sellDate.toISOString().slice(0, 7);
      monthly.set(monthKey, (monthly.get(monthKey) || 0) + entry.netProfitLoss);
    }
  }

  summary.profitLossByCurrency = [...currencyTotals.entries()]
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([currency, netProfitLoss]) => ({
      currency,
      netProfitLoss: Math.round((netProfitLoss + Number.EPSILON) * 100) / 100,
    }));
  summary.totalProfitLoss = Math.round((summary.totalProfitLoss + Number.EPSILON) * 100) / 100;
  summary.totalInvestment = Math.round((summary.totalInvestment + Number.EPSILON) * 100) / 100;
  summary.totalSellingAmount = Math.round((summary.totalSellingAmount + Number.EPSILON) * 100) / 100;
  summary.winRate = summary.totalTrades
    ? Math.round((summary.winningTrades / summary.totalTrades) * 10000) / 100
    : 0;

  const monthlyPerformance = [...monthly.entries()]
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([month, netProfitLoss]) => ({
      month,
      label: new Intl.DateTimeFormat('en-IN', {
        month: 'short',
        year: '2-digit',
        timeZone: 'UTC',
      }).format(new Date(`${month}-01T00:00:00.000Z`)),
      netProfitLoss: Math.round((netProfitLoss + Number.EPSILON) * 100) / 100,
    }));

  return { summary, monthlyPerformance };
};

export const listJournalEntries = async (req, res) => {
  try {
    const { from, to, tradeType, outcome } = req.query;
    const search = req.query.search ?? '';
    const query = { user: req.user._id };

    if (typeof search !== 'string' || search.length > 80) {
      return res.status(400).json({ success: false, message: 'Invalid search text.' });
    }

    if (tradeType && !['Intraday', 'Swing', 'Positional'].includes(tradeType)) {
      return res.status(400).json({ success: false, message: 'Invalid trade type filter.' });
    }

    if (outcome && !['win', 'loss', 'breakeven'].includes(outcome)) {
      return res.status(400).json({ success: false, message: 'Invalid outcome filter.' });
    }

    if ((from && !parseQueryDate(from)) || (to && !parseQueryDate(to))) {
      return res.status(400).json({ success: false, message: 'Enter a valid date range.' });
    }

    if (from && to && from > to) {
      return res.status(400).json({ success: false, message: 'Start date must not be after end date.' });
    }

    if (tradeType) query.tradeType = tradeType;
    if (from || to) {
      query.sellDate = {};
      if (from) query.sellDate.$gte = parseQueryDate(from);
      if (to) query.sellDate.$lt = parseQueryDate(to, true);
    }

    if (outcome === 'win') query.netProfitLoss = { $gt: 0 };
    if (outcome === 'loss') query.netProfitLoss = { $lt: 0 };
    if (outcome === 'breakeven') query.netProfitLoss = 0;

    if (search.trim()) {
      const matcher = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [{ stockName: matcher }, { symbol: matcher }];
    }

    const entries = await JournalEntry.find(query).sort({ sellDate: -1, createdAt: -1 }).lean();
    const { summary, monthlyPerformance } = summarizeEntries(entries);

    return res.status(200).json({ success: true, entries, summary, monthlyPerformance });
  } catch (error) {
    console.error('Journal list error:', error);
    return res.status(500).json({ success: false, message: 'Unable to load journal entries.' });
  }
};

export const createJournalEntry = async (req, res) => {
  try {
    const entry = await JournalEntry.create(toEntryRecord(req.user._id, req.validatedBody));
    return res.status(201).json({ success: true, entry });
  } catch (error) {
    console.error('Journal create error:', error);
    return res.status(500).json({ success: false, message: 'Unable to save this trade.' });
  }
};

export const syncForexPracticeTrades = async (req, res) => {
  try {
    const entries = [];
    for (const trade of req.validatedBody.trades) {
      const currency = trade.pair.split('/')[1];
      const record = toEntryRecord(req.user._id, {
        stockName: trade.pair,
        symbol: trade.pair,
        buyPrice: trade.entryPrice,
        sellPrice: trade.exitPrice,
        quantity: trade.units,
        buyDate: trade.openedAt.slice(0, 10),
        sellDate: trade.closedAt.slice(0, 10),
        tradeType: 'Positional',
        strategy: 'Forex demo practice',
        entryReason: `Simulated ${trade.side} entry; no real order was placed.`,
        exitReason: 'Simulated position closed at the provider quote.',
        stopLoss: null,
        targetPrice: null,
        charges: 0,
        notes: 'Simulated Forex practice trade. No broker order was placed.',
        assetClass: 'Forex',
        currency,
        side: trade.side,
        source: 'forex-practice',
        sourceTradeId: trade.tradeId,
      });
      const filter = {
        user: req.user._id,
        source: 'forex-practice',
        sourceTradeId: trade.tradeId,
      };

      try {
        const entry = await JournalEntry.findOneAndUpdate(
          filter,
          { $setOnInsert: record },
          { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
        );
        entries.push(entry);
      } catch (error) {
        if (error.code !== 11000) throw error;
        const entry = await JournalEntry.findOne(filter);
        if (!entry) throw error;
        entries.push(entry);
      }
    }

    return res.status(200).json({
      success: true,
      entries,
      syncedCount: entries.length,
    });
  } catch (error) {
    console.error('Forex journal sync error:', error);
    return res.status(500).json({ success: false, message: 'Unable to sync Forex practice trades to your journal.' });
  }
};

export const updateJournalEntry = async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid journal entry ID.' });
  }

  try {
    const currentEntry = await JournalEntry.findOne({
      _id: req.params.id,
      user: req.user._id,
    }).lean();

    if (!currentEntry) {
      return res.status(404).json({ success: false, message: 'Journal entry not found.' });
    }

    const entry = await JournalEntry.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      toEntryRecord(req.user._id, {
        ...req.validatedBody,
        assetClass: currentEntry.assetClass || 'Equity',
        currency: currentEntry.currency || 'INR',
        side: currentEntry.side || null,
        source: currentEntry.source || 'manual',
        sourceTradeId: currentEntry.sourceTradeId || null,
      }),
      { new: true, runValidators: true }
    );

    if (!entry) {
      return res.status(404).json({ success: false, message: 'Journal entry not found.' });
    }

    return res.status(200).json({ success: true, entry });
  } catch (error) {
    console.error('Journal update error:', error);
    return res.status(500).json({ success: false, message: 'Unable to update this trade.' });
  }
};

export const deleteJournalEntry = async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid journal entry ID.' });
  }

  try {
    const entry = await JournalEntry.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!entry) {
      return res.status(404).json({ success: false, message: 'Journal entry not found.' });
    }

    return res.status(200).json({ success: true, message: 'Trade deleted.' });
  } catch (error) {
    console.error('Journal delete error:', error);
    return res.status(500).json({ success: false, message: 'Unable to delete this trade.' });
  }
};
