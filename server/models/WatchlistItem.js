import mongoose from 'mongoose';

const watchlistItemSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    symbol: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 24,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    exchange: {
      type: String,
      enum: ['NSE', 'BSE'],
      required: true,
    },
    micCode: {
      type: String,
      enum: ['XNSE', 'XBOM'],
      required: true,
    },
    currency: {
      type: String,
      default: 'INR',
    },
  },
  { timestamps: true }
);

watchlistItemSchema.index({ user: 1, micCode: 1, symbol: 1 }, { unique: true });

const WatchlistItem = mongoose.model('WatchlistItem', watchlistItemSchema);

export default WatchlistItem;
