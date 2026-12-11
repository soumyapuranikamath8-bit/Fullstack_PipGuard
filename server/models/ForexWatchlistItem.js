import mongoose from 'mongoose';

import { FOREX_PAIRS } from '../services/twelveData.service.js';

const forexWatchlistItemSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    pair: {
      type: String,
      enum: FOREX_PAIRS,
      required: true,
    },
  },
  { timestamps: true }
);

forexWatchlistItemSchema.index({ user: 1, pair: 1 }, { unique: true });

const ForexWatchlistItem = mongoose.model('ForexWatchlistItem', forexWatchlistItemSchema);

export default ForexWatchlistItem;
