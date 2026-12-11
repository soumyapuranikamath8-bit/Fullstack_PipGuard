export const findSupportResistance = (bars, currentPrice) => {
  if (!Number.isFinite(currentPrice) || bars.length < 5) {
    return { support: [], resistance: [] };
  }

  const recentBars = bars.slice(-160);
  const supports = [];
  const resistances = [];

  for (let index = 2; index < recentBars.length - 2; index += 1) {
    const bar = recentBars[index];
    const neighbors = recentBars.slice(index - 2, index + 3).filter((_, offset) => offset !== 2);
    if (neighbors.every((neighbor) => bar.low < neighbor.low)) supports.push(bar.low);
    if (neighbors.every((neighbor) => bar.high > neighbor.high)) resistances.push(bar.high);
  }

  const selectLevels = (levels, direction) => {
    const sorted = levels
      .filter((level) => direction === 'below' ? level < currentPrice : level > currentPrice)
      .sort((first, second) => direction === 'below' ? second - first : first - second);
    const distinct = [];

    sorted.forEach((level) => {
      if (!distinct.some((selected) => Math.abs(selected - level) <= currentPrice * 0.0001)) {
        distinct.push(level);
      }
    });

    return distinct.slice(0, 2).map((price) => ({ price }));
  };

  return {
    support: selectLevels(supports, 'below'),
    resistance: selectLevels(resistances, 'above'),
  };
};
