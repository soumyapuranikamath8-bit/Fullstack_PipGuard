const roundCurrency = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

export const calculateTrade = ({
  buyPrice,
  sellPrice,
  quantity,
  charges,
  assetClass = 'Equity',
  side = 'buy',
}) => {
  const investmentAmount = roundCurrency(buyPrice * quantity);
  const sellingAmount = roundCurrency(sellPrice * quantity);
  const priceDifference =
    assetClass === 'Forex' && side === 'sell'
      ? buyPrice - sellPrice
      : sellPrice - buyPrice;
  const grossProfitLoss = roundCurrency(priceDifference * quantity);
  const netProfitLoss = roundCurrency(grossProfitLoss - charges);

  return {
    investmentAmount,
    sellingAmount,
    grossProfitLoss,
    netProfitLoss,
    profitLossPercent: roundCurrency((netProfitLoss / investmentAmount) * 100),
  };
};
