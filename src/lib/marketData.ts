import { NSE_STOCKS, type StockUniverseItem } from './constants';
import type { StockCandle, StockQuote, TechnicalMetrics } from './types';

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function formatINR(amount: number, showSign = false): string {
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  if (amount < 0) return `-₹${formatted}`;
  if (showSign && amount > 0) return `+₹${formatted}`;
  return `₹${formatted}`;
}

export function formatINRCompact(amount: number): string {
  if (Math.abs(amount) >= 10000000) return `₹${(amount / 10000000).toFixed(2)} Cr`;
  if (Math.abs(amount) >= 100000) return `₹${(amount / 100000).toFixed(2)} L`;
  return formatINR(amount);
}

export function computeSMA(values: number[], period: number): Array<number | null> {
  return values.map((_, idx) => {
    if (idx + 1 < period) return null;
    let sum = 0;
    for (let j = idx - period + 1; j <= idx; j++) sum += values[j];
    return Number((sum / period).toFixed(2));
  });
}

export function computeRSI(closes: number[], period = 14): number {
  if (closes.length <= period) return 50;
  let gains = 0;
  let losses = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return Number((100 - 100 / (1 + rs)).toFixed(2));
}

export function computeAnnualizedVolatilityPct(closes: number[]): number {
  if (closes.length < 3) return 0;
  const returns: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    if (closes[i - 1] > 0) {
      returns.push(Math.log(closes[i] / closes[i - 1]));
    }
  }
  if (returns.length < 2) return 0;
  const mean = returns.reduce((acc, r) => acc + r, 0) / returns.length;
  const variance = returns.reduce((acc, r) => acc + (r - mean) ** 2, 0) / (returns.length - 1);
  return Number((Math.sqrt(variance * 252) * 100).toFixed(2));
}

export function computeVaR95DailyPct(annualizedVolPct: number): number {
  const dailyVol = annualizedVolPct / Math.sqrt(252);
  return Number((1.645 * dailyVol).toFixed(2));
}

export function computeMarketMetrics(candles: StockCandle[], fiftyTwoWeekHigh: number): TechnicalMetrics {
  const closes = candles.map((c) => c.close);
  const latestClose = closes[closes.length - 1] ?? 0;
  const sma20Arr = computeSMA(closes, 20);
  const sma50Arr = computeSMA(closes, 50);
  const sma20 = sma20Arr[sma20Arr.length - 1] ?? latestClose;
  const sma50 = sma50Arr[sma50Arr.length - 1] ?? latestClose;
  const rsi14 = computeRSI(closes, 14);
  const annualizedVolatilityPct = computeAnnualizedVolatilityPct(closes);
  const var95DailyPct = computeVaR95DailyPct(annualizedVolatilityPct);

  let trend: TechnicalMetrics['trend'] = 'Neutral';
  if (latestClose > sma20 * 1.01 && sma20 >= sma50 * 0.995) trend = 'Bullish';
  else if (latestClose < sma20 * 0.99 && sma20 <= sma50 * 1.005) trend = 'Bearish';

  const distanceFrom52WHighPct =
    fiftyTwoWeekHigh > 0 ? Number((((latestClose - fiftyTwoWeekHigh) / fiftyTwoWeekHigh) * 100).toFixed(2)) : 0;

  return {
    latestClose: Number(latestClose.toFixed(2)),
    sma20: Number(sma20.toFixed(2)),
    sma50: Number(sma50.toFixed(2)),
    rsi14,
    annualizedVolatilityPct,
    var95DailyPct,
    trend,
    distanceFrom52WHighPct,
  };
}

export function findStockItem(ticker: string): StockUniverseItem {
  const clean = ticker.trim().toUpperCase();
  const withNs = clean.endsWith('.NS') || clean.endsWith('.BO') ? clean : `${clean}.NS`;
  const existing = NSE_STOCKS.find((s) => s.ticker === withNs);
  if (existing) return existing;

  // Deterministic study profile for custom NSE ticker queries
  const seed = hashString(withNs);
  const basePrice = Number((250 + (seed % 3200) + ((seed % 99) / 100)).toFixed(2));
  return {
    ticker: withNs,
    name: withNs.replace(/\.(NS|BO)$/i, '') + ' India Ltd.',
    sector: 'NSE Equity (Study Profile)',
    exchange: 'NSE',
    basePrice,
    peRatio: Number((14 + (seed % 26) + 0.4).toFixed(1)),
    marketCapCr: 45000 + (seed % 420000),
    dividendYield: Number((0.4 + ((seed % 24) / 10)).toFixed(2)),
    beta: Number((0.75 + ((seed % 70) / 100)).toFixed(2)),
    dayHighFactor: 1.015,
    dayLowFactor: 0.986,
    fiftyTwoWeekHigh: Number((basePrice * 1.24).toFixed(2)),
    fiftyTwoWeekLow: Number((basePrice * 0.78).toFixed(2)),
    description: `Study equity profile for ${withNs} generated for educational chart, indicator, and verification practice.`,
  };
}

export function buildDeterministicStockQuote(ticker: string, days = 90): StockQuote {
  const item = findStockItem(ticker);
  const seed = hashString(`${item.ticker}:2026-12`);
  const rng = mulberry32(seed);

  const rawCandles: Array<{ date: string; open: number; high: number; low: number; close: number; volume: number }> = [];
  const today = new Date('2026-12-30T10:00:00Z');
  const dates: string[] = [];
  const cursor = new Date(today);
  while (dates.length < days) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      dates.push(cursor.toISOString().slice(0, 10));
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  dates.reverse();

  // Generate smooth series ending close to basePrice
  let price = item.basePrice * (0.91 + rng() * 0.14);
  const drift = 0.0005 + (rng() - 0.45) * 0.0012;
  const vol = 0.011 + item.beta * 0.006;

  for (let i = 0; i < dates.length; i++) {
    const shock = (rng() + rng() + rng() - 1.5) * 1.6;
    const open = price;
    const close = Math.max(50, open * (1 + drift + vol * shock));
    const intradaySpread = Math.abs(close - open) + open * (0.004 + rng() * 0.008);
    const high = Math.max(open, close) + intradaySpread * rng() * 0.65;
    const low = Math.max(10, Math.min(open, close) - intradaySpread * rng() * 0.65);
    const volume = Math.round(1400000 + rng() * 4800000);
    rawCandles.push({
      date: dates[i],
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2)),
      volume,
    });
    price = close;
  }

  // Re-anchor final close cleanly to item.basePrice for realistic consistency
  const finalClose = rawCandles[rawCandles.length - 1].close;
  const scale = item.basePrice / finalClose;
  const anchored = rawCandles.map((c) => ({
    ...c,
    open: Number((c.open * scale).toFixed(2)),
    high: Number((c.high * scale).toFixed(2)),
    low: Number((c.low * scale).toFixed(2)),
    close: Number((c.close * scale).toFixed(2)),
  }));

  const closes = anchored.map((c) => c.close);
  const sma20Arr = computeSMA(closes, 20);
  const sma50Arr = computeSMA(closes, 50);

  const candles: StockCandle[] = anchored.map((c, idx) => ({
    ...c,
    sma20: sma20Arr[idx],
    sma50: sma50Arr[idx],
  }));

  const latest = candles[candles.length - 1];
  const prev = candles[candles.length - 2] ?? latest;
  const change = Number((latest.close - prev.close).toFixed(2));
  const changePct = prev.close > 0 ? Number(((change / prev.close) * 100).toFixed(2)) : 0;

  return {
    ticker: item.ticker,
    name: item.name,
    sector: item.sector,
    exchange: 'NSE',
    price: latest.close,
    previousClose: prev.close,
    change,
    changePct,
    dayHigh: Number(Math.max(latest.high, latest.close * 1.005).toFixed(2)),
    dayLow: Number(Math.min(latest.low, latest.close * 0.995).toFixed(2)),
    peRatio: item.peRatio,
    marketCapCr: item.marketCapCr,
    dividendYield: item.dividendYield,
    beta: item.beta,
    fiftyTwoWeekHigh: Math.max(item.fiftyTwoWeekHigh, ...candles.map((c) => c.high)),
    fiftyTwoWeekLow: Math.min(item.fiftyTwoWeekLow, ...candles.map((c) => c.low)),
    description: item.description,
    dataSource: 'reference_study',
    asOfDate: latest.date,
    candles,
  };
}
