import mongoose from 'mongoose';

const journalEntrySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assetClass: {
      type: String,
      enum: ['Equity', 'Forex'],
      default: 'Equity',
    },
    currency: {
      type: String,
      uppercase: true,
      minlength: 3,
      maxlength: 3,
      default: 'INR',
    },
    side: {
      type: String,
      enum: ['buy', 'sell'],
      default: null,
    },
    source: {
      type: String,
      enum: ['manual', 'forex-practice'],
      default: 'manual',
    },
    sourceTradeId: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },
    stockName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    symbol: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 24,
    },
    buyPrice: {
      type: Number,
      required: true,
      min: 0.01,
    },
    sellPrice: {
      type: Number,
      required: true,
      min: 0.01,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0.000001,
    },
    buyDate: {
      type: Date,
      required: true,
    },
    sellDate: {
      type: Date,
      required: true,
    },
    tradeType: {
      type: String,
      enum: ['Intraday', 'Swing', 'Positional'],
      required: true,
    },
    strategy: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    entryReason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    exitReason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    stopLoss: {
      type: Number,
      min: 0,
      default: null,
    },
    targetPrice: {
      type: Number,
      min: 0,
      default: null,
    },
    charges: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: '',
    },
    investmentAmount: {
      type: Number,
      required: true,
    },
    sellingAmount: {
      type: Number,
      required: true,
    },
    grossProfitLoss: {
      type: Number,
      required: true,
    },
    netProfitLoss: {
      type: Number,
      required: true,
    },
    profitLossPercent: {
      type: Number,
      required: true,
    },
  },
  { timestamps: true }
);

journalEntrySchema.index({ user: 1, sellDate: -1 });
journalEntrySchema.index(
  { user: 1, source: 1, sourceTradeId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      source: 'forex-practice',
      sourceTradeId: { $type: 'string' },
    },
  }
);

const JournalEntry = mongoose.model('JournalEntry', journalEntrySchema);

export default JournalEntry;
