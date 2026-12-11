export const validateBracketOrder = ({ side, entryPrice, stopLoss, takeProfit }) => {
  const entry = Number(entryPrice);
  const stop = Number(stopLoss);
  const target = Number(takeProfit);

  if (![entry, stop, target].every((price) => Number.isFinite(price) && price > 0)) {
    return 'Enter a positive entry price, stop loss, and take profit.';
  }

  if (side === 'buy' && !(stop < entry && target > entry)) {
    return 'For a Buy, stop loss must be below entry and take profit must be above entry.';
  }

  if (side === 'sell' && !(stop > entry && target < entry)) {
    return 'For a Sell, stop loss must be above entry and take profit must be below entry.';
  }

  return '';
};

export const getBracketExit = (trade, currentPrice) => {
  const price = Number(currentPrice);
  const stop = Number(trade.stopLoss);
  const target = Number(trade.takeProfit);

  if (![price, stop, target].every(Number.isFinite)) return null;

  if (trade.side === 'buy') {
    if (price <= stop) return { price: stop, reason: 'Stop loss' };
    if (price >= target) return { price: target, reason: 'Take profit' };
  }

  if (trade.side === 'sell') {
    if (price >= stop) return { price: stop, reason: 'Stop loss' };
    if (price <= target) return { price: target, reason: 'Take profit' };
  }

  return null;
};
