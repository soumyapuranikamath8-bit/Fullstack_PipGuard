export const INITIAL_PRACTICE_BALANCE_USD = 10000;

export const convertForexPnlToUsd = (amount, pair, price) => {
  const pnl = Number(amount);
  const rate = Number(price);
  const [base, quote] = typeof pair === 'string' ? pair.split('/') : [];

  if (!Number.isFinite(pnl) || !base || !quote) return null;
  if (quote === 'USD') return pnl;
  if (base === 'USD' && Number.isFinite(rate) && rate > 0) return pnl / rate;
  return null;
};

export const calculatePracticeAccount = (
  demo,
  currentPrices,
  startingBalance = INITIAL_PRACTICE_BALANCE_USD
) => {
  if (
    !Array.isArray(demo?.open) ||
    !Array.isArray(demo?.closed) ||
    !Number.isFinite(Number(startingBalance))
  ) {
    return { balanceUsd: null, unrealizedPnlUsd: null, equityUsd: null };
  }

  let balanceUsd = Number(startingBalance);
  for (const trade of demo.closed) {
    const realizedPnl = convertForexPnlToUsd(
      trade.realizedPnl,
      trade.pair,
      trade.exitPrice
    );
    if (realizedPnl == null) {
      return { balanceUsd: null, unrealizedPnlUsd: null, equityUsd: null };
    }
    balanceUsd += realizedPnl;
  }

  let unrealizedPnlUsd = 0;
  for (const trade of demo.open) {
    const currentPrice = Number(currentPrices?.[trade.pair]);
    const entryPrice = Number(trade.entryPrice);
    const units = Number(trade.units);
    if (
      !Number.isFinite(currentPrice) ||
      currentPrice <= 0 ||
      !Number.isFinite(entryPrice) ||
      !Number.isFinite(units)
    ) {
      return { balanceUsd, unrealizedPnlUsd: null, equityUsd: null };
    }

    const quotePnl =
      (trade.side === 'buy' ? 1 : -1) * (currentPrice - entryPrice) * units;
    const positionPnlUsd = convertForexPnlToUsd(
      quotePnl,
      trade.pair,
      currentPrice
    );
    if (positionPnlUsd == null) {
      return { balanceUsd, unrealizedPnlUsd: null, equityUsd: null };
    }
    unrealizedPnlUsd += positionPnlUsd;
  }

  return {
    balanceUsd,
    unrealizedPnlUsd,
    equityUsd: balanceUsd + unrealizedPnlUsd,
  };
};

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
