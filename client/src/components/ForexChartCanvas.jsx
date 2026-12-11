import { useEffect, useRef, useState } from 'react';
import { CrosshairMode, createChart } from 'lightweight-charts';

const formatPrice = (value, currency) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: currency === 'JPY' ? 3 : 5,
  }).format(value);

const toUnixTime = (time) => {
  if (typeof time === 'number') return time;
  if (time && typeof time === 'object' && 'year' in time) {
    return Math.floor(Date.UTC(time.year, time.month - 1, time.day) / 1000);
  }
  return null;
};

function ForexChartCanvas({
  bars,
  pair,
  quoteCurrency,
  chartType,
  indicators,
  ema20,
  ema50,
  ema200,
  bollingerBands,
  levels,
  markers,
  practiceOrders,
  drawings,
  tool,
  onCompleteDrawing,
}) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const primarySeriesRef = useRef(null);
  const ema20Ref = useRef(null);
  const ema50Ref = useRef(null);
  const ema200Ref = useRef(null);
  const bollingerRefs = useRef([]);
  const levelLinesRef = useRef([]);
  const practiceLinesRef = useRef([]);
  const [chartRevision, setChartRevision] = useState(0);
  const [firstPoint, setFirstPoint] = useState(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !bars.length) return undefined;

    const chart = createChart(container, {
      width: container.clientWidth,
      height: 380,
      layout: { background: { color: '#0b1727' }, textColor: '#9aaabd', fontFamily: 'DM Sans, sans-serif', fontSize: 16 },
      grid: { vertLines: { color: '#1b2b40' }, horzLines: { color: '#1b2b40' } },
      rightPriceScale: { borderColor: '#2a3a50' },
      timeScale: { borderColor: '#2a3a50', timeVisible: true, secondsVisible: false, rightOffset: 4 },
      crosshair: { mode: CrosshairMode.Normal },
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: true },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
      localization: {
        priceFormatter: (price) => formatPrice(price, quoteCurrency),
      },
    });
    let primarySeries;
    if (chartType === 'line') {
      primarySeries = chart.addLineSeries({
        color: '#a3ff65',
        lineWidth: 2,
        lastValueVisible: true,
        priceLineVisible: true,
      });
    } else if (chartType === 'area') {
      primarySeries = chart.addAreaSeries({
        lineColor: '#a3ff65',
        topColor: 'rgba(163, 255, 101, 0.24)',
        bottomColor: 'rgba(163, 255, 101, 0.02)',
        lineWidth: 2,
        lastValueVisible: true,
        priceLineVisible: true,
      });
    } else {
      primarySeries = chart.addCandlestickSeries({
        upColor: '#a3ff65',
        downColor: '#ff7272',
        borderUpColor: '#a3ff65',
        borderDownColor: '#ff7272',
        wickUpColor: '#a3ff65',
        wickDownColor: '#ff7272',
      });
    }

    const ema20Series = chart.addLineSeries({
      color: '#72bbff',
      lineWidth: 2,
      title: 'EMA 20',
      lastValueVisible: false,
      priceLineVisible: false,
    });
    const ema50Series = chart.addLineSeries({
      color: '#c49bff',
      lineWidth: 2,
      title: 'EMA 50',
      lastValueVisible: false,
      priceLineVisible: false,
    });
    const ema200Series = chart.addLineSeries({
      color: '#ffd166',
      lineWidth: 2,
      title: 'EMA 200',
      lastValueVisible: false,
      priceLineVisible: false,
    });
    const bollingerSeries = [
      chart.addLineSeries({
        color: '#8c85ff',
        lineWidth: 1,
        title: 'Bollinger upper',
        lastValueVisible: false,
        priceLineVisible: false,
      }),
      chart.addLineSeries({
        color: 'rgba(140, 133, 255, 0.65)',
        lineWidth: 1,
        title: 'Bollinger middle',
        lastValueVisible: false,
        priceLineVisible: false,
      }),
      chart.addLineSeries({
        color: '#8c85ff',
        lineWidth: 1,
        title: 'Bollinger lower',
        lastValueVisible: false,
        priceLineVisible: false,
      }),
    ];

    chartRef.current = chart;
    primarySeriesRef.current = primarySeries;
    ema20Ref.current = ema20Series;
    ema50Ref.current = ema50Series;
    ema200Ref.current = ema200Series;
    bollingerRefs.current = bollingerSeries;
    setChartRevision((revision) => revision + 1);

    const updateSize = () => {
      chart.applyOptions({ width: container.clientWidth });
      setChartRevision((revision) => revision + 1);
    };
    const updateRange = () => setChartRevision((revision) => revision + 1);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null;
    observer?.observe(container);
    chart.timeScale().subscribeVisibleTimeRangeChange(updateRange);
    if (!observer) window.addEventListener('resize', updateSize);

    return () => {
      observer?.disconnect();
      chart.timeScale().unsubscribeVisibleTimeRangeChange(updateRange);
      if (!observer) window.removeEventListener('resize', updateSize);
      levelLinesRef.current.forEach((line) => primarySeries.removePriceLine(line));
      levelLinesRef.current = [];
      practiceLinesRef.current.forEach((line) => primarySeries.removePriceLine(line));
      practiceLinesRef.current = [];
      chart.remove();
      chartRef.current = null;
      primarySeriesRef.current = null;
      ema20Ref.current = null;
      ema50Ref.current = null;
      ema200Ref.current = null;
      bollingerRefs.current = [];
    };
  }, [pair, quoteCurrency, chartType]);

  useEffect(() => {
    const chart = chartRef.current;
    const primarySeries = primarySeriesRef.current;
    if (!chart || !primarySeries || !bars.length) return;

    const visibleRange = chart.timeScale().getVisibleLogicalRange();
    const data = chartType === 'candles'
      ? bars.map(({ time, open, high, low, close }) => ({ time, open, high, low, close }))
      : bars.map(({ time, close }) => ({ time, value: close }));
    primarySeries.setData(data);

    if (visibleRange) chart.timeScale().setVisibleLogicalRange(visibleRange);
    else chart.timeScale().fitContent();
  }, [bars, chartType]);

  useEffect(() => {
    ema20Ref.current?.setData(ema20);
    ema20Ref.current?.applyOptions({ visible: indicators.ema20 });
    ema50Ref.current?.setData(ema50);
    ema50Ref.current?.applyOptions({ visible: indicators.ema50 });
    ema200Ref.current?.setData(ema200);
    ema200Ref.current?.applyOptions({ visible: indicators.ema200 });
    bollingerRefs.current.forEach((series, index) => {
      const key = ['upper', 'middle', 'lower'][index];
      series.setData(bollingerBands.map((point) => ({ time: point.time, value: point[key] })));
      series.applyOptions({ visible: indicators.bollinger });
    });
  }, [ema20, ema50, ema200, bollingerBands, indicators.ema20, indicators.ema50, indicators.ema200, indicators.bollinger, pair, chartType]);

  useEffect(() => {
    primarySeriesRef.current?.setMarkers(markers);
  }, [markers, pair, chartType]);

  useEffect(() => {
    const primarySeries = primarySeriesRef.current;
    if (!primarySeries) return undefined;

    levelLinesRef.current.forEach((line) => primarySeries.removePriceLine(line));
    levelLinesRef.current = [
      ...levels.support.map(({ price }) => primarySeries.createPriceLine({
        price,
        color: '#56c5a5',
        lineWidth: 1,
        lineStyle: 2,
        axisLabelVisible: true,
        title: 'Support',
      })),
      ...levels.resistance.map(({ price }) => primarySeries.createPriceLine({
        price,
        color: '#ff8585',
        lineWidth: 1,
        lineStyle: 2,
        axisLabelVisible: true,
        title: 'Resistance',
      })),
    ];

    return undefined;
  }, [levels, pair, chartType]);

  useEffect(() => {
    const primarySeries = primarySeriesRef.current;
    if (!primarySeries) return;

    practiceLinesRef.current.forEach((line) => primarySeries.removePriceLine(line));
    practiceLinesRef.current = practiceOrders.flatMap((order) => {
      const historical = !order.isOpen;
      const prefix = historical ? 'Past ' : '';
      return [
        primarySeries.createPriceLine({
          price: order.entryPrice,
          color: historical ? '#62804d' : '#a3ff65',
          lineWidth: 2,
          lineStyle: 2,
          axisLabelVisible: true,
          title: `${prefix}Entry`,
        }),
        ...(Number.isFinite(Number(order.stopLoss)) ? [primarySeries.createPriceLine({
          price: order.stopLoss,
          color: historical ? '#84545b' : '#ff7272',
          lineWidth: 2,
          lineStyle: 2,
          axisLabelVisible: true,
          title: `${prefix}Stoploss`,
        })] : []),
        ...(Number.isFinite(Number(order.takeProfit)) ? [primarySeries.createPriceLine({
          price: order.takeProfit,
          color: historical ? '#806e47' : '#f2cf79',
          lineWidth: 2,
          lineStyle: 2,
          axisLabelVisible: true,
          title: `${prefix}Take Profit`,
        })] : []),
      ];
    });
  }, [practiceOrders, pair, chartType]);

  useEffect(() => {
    setFirstPoint(null);
  }, [tool, pair]);

  const pointFor = (point) => {
    const chart = chartRef.current;
    const primarySeries = primarySeriesRef.current;
    if (!chart || !primarySeries) return null;
    const x = chart.timeScale().timeToCoordinate(point.time);
    const y = primarySeries.priceToCoordinate(point.price);
    return x == null || y == null ? null : { x, y };
  };

  const handleDrawClick = (event) => {
    if (!tool || !chartRef.current || !primarySeriesRef.current) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const time = toUnixTime(chartRef.current.timeScale().coordinateToTime(x));
    const price = primarySeriesRef.current.coordinateToPrice(y);
    if (time == null || price == null || !Number.isFinite(price)) return;

    const point = { time, price };
    if (tool === 'horizontal') {
      onCompleteDrawing({ type: 'horizontal', points: [point] });
      return;
    }

    if (!firstPoint) {
      setFirstPoint(point);
    } else {
      onCompleteDrawing({ type: 'trendline', points: [firstPoint, point] });
      setFirstPoint(null);
    }
  };

  const drawingLines = drawings
    .map((drawing) => ({
      drawing,
      points: drawing.points.map(pointFor),
    }))
    .filter(({ points }) => points.every(Boolean));

  return (
    <div className="forex-chart-host">
      <div className="forex-chart-container" ref={containerRef} />
      <svg
        className="forex-drawing-svg"
        width="100%"
        height="100%"
        aria-hidden="true"
        key={chartRevision}
      >
        {drawingLines.map(({ drawing, points }, index) => (
          drawing.type === 'horizontal'
            ? <line key={`horizontal-${index}`} x1="0" x2="100%" y1={points[0].y} y2={points[0].y} stroke="#f2cf79" strokeWidth="2" strokeDasharray="7 5" />
            : <line key={`trend-${index}`} x1={points[0].x} y1={points[0].y} x2={points[1].x} y2={points[1].y} stroke="#72bbff" strokeWidth="2" />
        ))}
        {firstPoint && pointFor(firstPoint) && (
          <circle cx={pointFor(firstPoint).x} cy={pointFor(firstPoint).y} r="5" fill="#72bbff" />
        )}
      </svg>
      <div
        className={`forex-drawing-capture ${tool ? 'active' : ''}`}
        onClick={handleDrawClick}
        role={tool ? 'button' : undefined}
        tabIndex={tool ? 0 : undefined}
        aria-label={tool === 'horizontal' ? 'Click chart to place a horizontal line' : 'Click chart twice to draw a trendline'}
      />
    </div>
  );
}

export default ForexChartCanvas;
