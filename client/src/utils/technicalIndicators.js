const emaValues = (values, period) => {
  const multiplier = 2 / (period + 1);
  const result = Array(values.length).fill(null);
  let average;

  values.forEach((value, index) => {
    average = average == null ? value : value * multiplier + average * (1 - multiplier);
    result[index] = average;
  });

  return result;
};

export const calculateEMA = (bars, period = 20) =>
  emaValues(bars.map((bar) => bar.close), period).map((value, index) => ({
    time: bars[index].time,
    value,
  }));

export const calculateBollingerBands = (bars, period = 20, multiplier = 2) => {
  if (!Number.isInteger(period) || period < 1 || bars.length < period) return [];

  const points = [];
  for (let index = period - 1; index < bars.length; index += 1) {
    const window = bars.slice(index - period + 1, index + 1);
    const mean = window.reduce((sum, bar) => sum + bar.close, 0) / period;
    const variance = window.reduce((sum, bar) => sum + (bar.close - mean) ** 2, 0) / period;
    const deviation = Math.sqrt(variance) * multiplier;
    points.push({
      time: bars[index].time,
      upper: mean + deviation,
      middle: mean,
      lower: mean - deviation,
    });
  }

  return points;
};

export const calculateSMA = (bars, period = 20) => {
  const points = [];

  for (let index = period - 1; index < bars.length; index += 1) {
    const window = bars.slice(index - period + 1, index + 1);
    const value = window.reduce((sum, bar) => sum + bar.close, 0) / period;
    points.push({ time: bars[index].time, value });
  }

  return points;
};

export const calculateRSI = (bars, period = 14) => {
  if (bars.length <= period) return [];

  const points = [];
  let averageGain = 0;
  let averageLoss = 0;

  for (let index = 1; index <= period; index += 1) {
    const difference = bars[index].close - bars[index - 1].close;
    averageGain += Math.max(difference, 0);
    averageLoss += Math.max(-difference, 0);
  }

  averageGain /= period;
  averageLoss /= period;

  const getValue = () => {
    if (averageGain === 0 && averageLoss === 0) return 50;
    if (averageLoss === 0) return 100;
    return 100 - 100 / (1 + averageGain / averageLoss);
  };

  points.push({ time: bars[period].time, value: getValue() });

  for (let index = period + 1; index < bars.length; index += 1) {
    const difference = bars[index].close - bars[index - 1].close;
    averageGain = (averageGain * (period - 1) + Math.max(difference, 0)) / period;
    averageLoss = (averageLoss * (period - 1) + Math.max(-difference, 0)) / period;
    points.push({ time: bars[index].time, value: getValue() });
  }

  return points;
};

export const calculateMACD = (bars, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) => {
  if (bars.length < slowPeriod) return [];

  const closes = bars.map((bar) => bar.close);
  const fast = emaValues(closes, fastPeriod);
  const slow = emaValues(closes, slowPeriod);
  const startIndex = slowPeriod - 1;
  const macd = bars.slice(startIndex).map((bar, index) => ({
    time: bar.time,
    value: fast[startIndex + index] - slow[startIndex + index],
  }));
  const signal = emaValues(macd.map((point) => point.value), signalPeriod);

  return macd.map((point, index) => ({
    time: point.time,
    macd: point.value,
    signal: signal[index],
    histogram: point.value - signal[index],
  }));
};
