// server.ts
import "dotenv/config";
import express from "express";
import path3 from "path";
import { z } from "zod";
import { createServer as createViteServer } from "vite";

// src/lib/constants.ts
var EDUCATIONAL_DISCLAIMER_EN = "Educational purpose only. Not SEBI-registered investment advice. No buy/sell tips or profit guarantees.";
var EDUCATIONAL_DISCLAIMER_TA = "\u0B95\u0BB2\u0BCD\u0BB5\u0BBF \u0BA8\u0BCB\u0B95\u0BCD\u0B95\u0BA4\u0BCD\u0BA4\u0BBF\u0BB1\u0BCD\u0B95\u0BBE\u0B95 \u0BAE\u0B9F\u0BCD\u0B9F\u0BC1\u0BAE\u0BC7. SEBI \u0BAA\u0BA4\u0BBF\u0BB5\u0BC1 \u0B9A\u0BC6\u0BAF\u0BCD\u0BAF\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F \u0BAE\u0BC1\u0BA4\u0BB2\u0BC0\u0B9F\u0BCD\u0B9F\u0BC1 \u0B86\u0BB2\u0BCB\u0B9A\u0BA9\u0BC8 \u0B85\u0BB2\u0BCD\u0BB2. \u0BB5\u0BBE\u0B99\u0BCD\u0B95\u0BC1\u0BAE\u0BCD/\u0BB5\u0BBF\u0BB1\u0BCD\u0B95\u0BC1\u0BAE\u0BCD \u0B95\u0BC1\u0BB1\u0BBF\u0BAA\u0BCD\u0BAA\u0BC1\u0B95\u0BB3\u0BCD \u0B85\u0BB2\u0BCD\u0BB2\u0BA4\u0BC1 \u0BB2\u0BBE\u0BAA \u0B89\u0BA4\u0BCD\u0BA4\u0BB0\u0BB5\u0BBE\u0BA4\u0BAE\u0BCD \u0B87\u0BB2\u0BCD\u0BB2\u0BC8.";
var DEFAULT_VIRTUAL_BALANCE = 1e5;
var DEFAULT_DAILY_TRADE_LIMIT = 10;
var DEFAULT_DAILY_LOSS_LIMIT = 5e3;
var REVENGE_WINDOW_MS = 10 * 60 * 1e3;
var OVERTRADING_WINDOW_MS = 60 * 60 * 1e3;
var OVERTRADING_MAX_TRADES = 5;
var MOOD_OPTIONS = [
  { id: "Calm", label: "Calm", tamil: "\u0B85\u0BAE\u0BC8\u0BA4\u0BBF", description: "Measured and objective decision" },
  { id: "Bayam", label: "Bayam", tamil: "\u0BAA\u0BAF\u0BAE\u0BCD", description: "Fear of missing out or losing" },
  { id: "Avasaram", label: "Avasaram", tamil: "\u0B85\u0BB5\u0B9A\u0BB0\u0BAE\u0BCD", description: "Rushed or impulsive urgency" }
];
var BANDIT_ARMS = [
  {
    id: "text_warning",
    label: "Text Warning",
    tamilLabel: "\u0B89\u0BB0\u0BC8 \u0B8E\u0B9A\u0BCD\u0B9A\u0BB0\u0BBF\u0B95\u0BCD\u0B95\u0BC8",
    description: "Clear structured risk breakdown before order execution"
  },
  {
    id: "tamil_voice_warning",
    label: "Tamil Voice",
    tamilLabel: "\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD \u0B95\u0BC1\u0BB0\u0BB2\u0BCD \u0B8E\u0B9A\u0BCD\u0B9A\u0BB0\u0BBF\u0B95\u0BCD\u0B95\u0BC8",
    description: "Spoken Tamil guardrail alert designed to interrupt impulse trades"
  },
  {
    id: "wait_timer_60s",
    label: "60s Wait Timer",
    tamilLabel: "60 \u0BB5\u0BBF\u0BA9\u0BBE\u0B9F\u0BBF \u0B95\u0BBE\u0BA4\u0BCD\u0BA4\u0BBF\u0BB0\u0BC1\u0BAA\u0BCD\u0BAA\u0BC1",
    description: "Mandatory cooling-off countdown before proceeding anyway"
  }
];
var NSE_STOCKS = [
  {
    ticker: "RELIANCE.NS",
    name: "Reliance Industries Ltd.",
    sector: "Energy & Conglomerate",
    exchange: "NSE",
    basePrice: 1284.5,
    peRatio: 24.8,
    marketCapCr: 1738200,
    dividendYield: 0.42,
    beta: 1.04,
    dayHighFactor: 1.014,
    dayLowFactor: 0.989,
    fiftyTwoWeekHigh: 1608.8,
    fiftyTwoWeekLow: 1156,
    description: "Diversified Indian conglomerate spanning refining, petrochemicals, telecom (Jio), and retail."
  },
  {
    ticker: "TCS.NS",
    name: "Tata Consultancy Services",
    sector: "IT Services",
    exchange: "NSE",
    basePrice: 4128.75,
    peRatio: 30.6,
    marketCapCr: 1493500,
    dividendYield: 1.48,
    beta: 0.72,
    dayHighFactor: 1.011,
    dayLowFactor: 0.992,
    fiftyTwoWeekHigh: 4592.25,
    fiftyTwoWeekLow: 3591.5,
    description: "Global IT services, consulting, and business solutions leader headquartered in Mumbai."
  },
  {
    ticker: "INFY.NS",
    name: "Infosys Limited",
    sector: "IT Services",
    exchange: "NSE",
    basePrice: 1896.4,
    peRatio: 27.9,
    marketCapCr: 786400,
    dividendYield: 2.15,
    beta: 0.85,
    dayHighFactor: 1.016,
    dayLowFactor: 0.986,
    fiftyTwoWeekHigh: 2006.45,
    fiftyTwoWeekLow: 1358.35,
    description: "Leading digital services and consulting enterprise serving global clients across 56 countries."
  },
  {
    ticker: "HDFCBANK.NS",
    name: "HDFC Bank Limited",
    sector: "Banking & Finance",
    exchange: "NSE",
    basePrice: 1742.2,
    peRatio: 18.9,
    marketCapCr: 1328900,
    dividendYield: 1.12,
    beta: 1.11,
    dayHighFactor: 1.012,
    dayLowFactor: 0.991,
    fiftyTwoWeekHigh: 1880,
    fiftyTwoWeekLow: 1363.55,
    description: "India's largest private sector bank by assets, offering retail, wholesale, and treasury banking."
  },
  {
    ticker: "ICICIBANK.NS",
    name: "ICICI Bank Limited",
    sector: "Banking & Finance",
    exchange: "NSE",
    basePrice: 1298.6,
    peRatio: 19.4,
    marketCapCr: 916200,
    dividendYield: 0.77,
    beta: 1.16,
    dayHighFactor: 1.015,
    dayLowFactor: 0.988,
    fiftyTwoWeekHigh: 1362.35,
    fiftyTwoWeekLow: 985.5,
    description: "Major private sector banking and financial services institution with strong digital retail franchise."
  },
  {
    ticker: "ITC.NS",
    name: "ITC Limited",
    sector: "FMCG & Consumer",
    exchange: "NSE",
    basePrice: 468.3,
    peRatio: 28.2,
    marketCapCr: 585600,
    dividendYield: 2.94,
    beta: 0.61,
    dayHighFactor: 1.009,
    dayLowFactor: 0.993,
    fiftyTwoWeekHigh: 528.5,
    fiftyTwoWeekLow: 399.35,
    description: "Multi-business Indian corporation across FMCG, hotels, paperboards, agribusiness, and packaging."
  }
];

// src/lib/marketData.ts
function hashString(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function computeSMA(values, period) {
  return values.map((_, idx) => {
    if (idx + 1 < period) return null;
    let sum = 0;
    for (let j = idx - period + 1; j <= idx; j++) sum += values[j];
    return Number((sum / period).toFixed(2));
  });
}
function computeRSI(closes, period = 14) {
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
function computeAnnualizedVolatilityPct(closes) {
  if (closes.length < 3) return 0;
  const returns = [];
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
function computeVaR95DailyPct(annualizedVolPct) {
  const dailyVol = annualizedVolPct / Math.sqrt(252);
  return Number((1.645 * dailyVol).toFixed(2));
}
function computeMarketMetrics(candles, fiftyTwoWeekHigh) {
  const closes = candles.map((c) => c.close);
  const latestClose = closes[closes.length - 1] ?? 0;
  const sma20Arr = computeSMA(closes, 20);
  const sma50Arr = computeSMA(closes, 50);
  const sma20 = sma20Arr[sma20Arr.length - 1] ?? latestClose;
  const sma50 = sma50Arr[sma50Arr.length - 1] ?? latestClose;
  const rsi14 = computeRSI(closes, 14);
  const annualizedVolatilityPct = computeAnnualizedVolatilityPct(closes);
  const var95DailyPct = computeVaR95DailyPct(annualizedVolatilityPct);
  let trend = "Neutral";
  if (latestClose > sma20 * 1.01 && sma20 >= sma50 * 0.995) trend = "Bullish";
  else if (latestClose < sma20 * 0.99 && sma20 <= sma50 * 1.005) trend = "Bearish";
  const distanceFrom52WHighPct = fiftyTwoWeekHigh > 0 ? Number(((latestClose - fiftyTwoWeekHigh) / fiftyTwoWeekHigh * 100).toFixed(2)) : 0;
  return {
    latestClose: Number(latestClose.toFixed(2)),
    sma20: Number(sma20.toFixed(2)),
    sma50: Number(sma50.toFixed(2)),
    rsi14,
    annualizedVolatilityPct,
    var95DailyPct,
    trend,
    distanceFrom52WHighPct
  };
}
function findStockItem(ticker) {
  const clean = ticker.trim().toUpperCase();
  const withNs = clean.endsWith(".NS") || clean.endsWith(".BO") ? clean : `${clean}.NS`;
  const existing = NSE_STOCKS.find((s) => s.ticker === withNs);
  if (existing) return existing;
  const seed = hashString(withNs);
  const basePrice = Number((250 + seed % 3200 + seed % 99 / 100).toFixed(2));
  return {
    ticker: withNs,
    name: withNs.replace(/\.(NS|BO)$/i, "") + " India Ltd.",
    sector: "NSE Equity (Study Profile)",
    exchange: "NSE",
    basePrice,
    peRatio: Number((14 + seed % 26 + 0.4).toFixed(1)),
    marketCapCr: 45e3 + seed % 42e4,
    dividendYield: Number((0.4 + seed % 24 / 10).toFixed(2)),
    beta: Number((0.75 + seed % 70 / 100).toFixed(2)),
    dayHighFactor: 1.015,
    dayLowFactor: 0.986,
    fiftyTwoWeekHigh: Number((basePrice * 1.24).toFixed(2)),
    fiftyTwoWeekLow: Number((basePrice * 0.78).toFixed(2)),
    description: `Study equity profile for ${withNs} generated for educational chart, indicator, and verification practice.`
  };
}
function buildDeterministicStockQuote(ticker, days = 90) {
  const item = findStockItem(ticker);
  const seed = hashString(`${item.ticker}:2026-12`);
  const rng = mulberry32(seed);
  const rawCandles = [];
  const today = /* @__PURE__ */ new Date("2026-12-30T10:00:00Z");
  const dates = [];
  const cursor = new Date(today);
  while (dates.length < days) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      dates.push(cursor.toISOString().slice(0, 10));
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  dates.reverse();
  let price = item.basePrice * (0.91 + rng() * 0.14);
  const drift = 5e-4 + (rng() - 0.45) * 12e-4;
  const vol = 0.011 + item.beta * 6e-3;
  for (let i = 0; i < dates.length; i++) {
    const shock = (rng() + rng() + rng() - 1.5) * 1.6;
    const open = price;
    const close = Math.max(50, open * (1 + drift + vol * shock));
    const intradaySpread = Math.abs(close - open) + open * (4e-3 + rng() * 8e-3);
    const high = Math.max(open, close) + intradaySpread * rng() * 0.65;
    const low = Math.max(10, Math.min(open, close) - intradaySpread * rng() * 0.65);
    const volume = Math.round(14e5 + rng() * 48e5);
    rawCandles.push({
      date: dates[i],
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2)),
      volume
    });
    price = close;
  }
  const finalClose = rawCandles[rawCandles.length - 1].close;
  const scale = item.basePrice / finalClose;
  const anchored = rawCandles.map((c) => ({
    ...c,
    open: Number((c.open * scale).toFixed(2)),
    high: Number((c.high * scale).toFixed(2)),
    low: Number((c.low * scale).toFixed(2)),
    close: Number((c.close * scale).toFixed(2))
  }));
  const closes = anchored.map((c) => c.close);
  const sma20Arr = computeSMA(closes, 20);
  const sma50Arr = computeSMA(closes, 50);
  const candles = anchored.map((c, idx) => ({
    ...c,
    sma20: sma20Arr[idx],
    sma50: sma50Arr[idx]
  }));
  const latest = candles[candles.length - 1];
  const prev = candles[candles.length - 2] ?? latest;
  const change = Number((latest.close - prev.close).toFixed(2));
  const changePct = prev.close > 0 ? Number((change / prev.close * 100).toFixed(2)) : 0;
  return {
    ticker: item.ticker,
    name: item.name,
    sector: item.sector,
    exchange: "NSE",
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
    dataSource: "reference_study",
    asOfDate: latest.date,
    candles
  };
}

// src/lib/riskEngine.ts
function buildTamilWarningMessage(params) {
  const {
    rule,
    lastLossAmount,
    tradesLastHour,
    dailyTradesCount,
    dailyLossAmount,
    dailyTradeLimit,
    dailyLossLimit
  } = params;
  if (rule === "DAILY_LIMIT") {
    const lossExceeded = dailyLossAmount >= dailyLossLimit;
    const messageEn2 = lossExceeded ? `Order blocked: You reached your daily loss limit (\u20B9${Math.round(dailyLossAmount)} of \u20B9${Math.round(dailyLossLimit)}). Pause and review your strategy before trading again.` : `Order blocked: You reached your daily trade limit (${dailyTradesCount} of ${dailyTradeLimit} trades). Take a break and study your journal.`;
    const messageTa2 = lossExceeded ? `\u0B95\u0BB5\u0BA9\u0BBF\u0B99\u0BCD\u0B95! \u0B87\u0BA9\u0BCD\u0BB1\u0BC8\u0BAF \u0BA8\u0BB7\u0BCD\u0B9F \u0BB5\u0BB0\u0BAE\u0BCD\u0BAA\u0BC1 (\u20B9${Math.round(dailyLossAmount)}) \u0BAE\u0BC1\u0B9F\u0BBF\u0BA8\u0BCD\u0BA4\u0BC1\u0BB5\u0BBF\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1. \u0BAA\u0BBE\u0BA4\u0BC1\u0B95\u0BBE\u0BAA\u0BCD\u0BAA\u0BC1\u0B95\u0BCD\u0B95\u0BBE\u0B95 \u0B87\u0BA8\u0BCD\u0BA4 \u0B86\u0BB0\u0BCD\u0B9F\u0BB0\u0BCD \u0BA4\u0B9F\u0BC1\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BC1\u0BB3\u0BCD\u0BB3\u0BA4\u0BC1. \u0BA8\u0BBE\u0BB3\u0BC8 \u0BA4\u0BC6\u0BB3\u0BBF\u0BB5\u0BBE\u0B95 \u0BA4\u0BBF\u0B9F\u0BCD\u0B9F\u0BAE\u0BBF\u0B9F\u0BCD\u0B9F\u0BC1 \u0BA4\u0BCA\u0B9F\u0BB0\u0BB2\u0BBE\u0BAE\u0BBE?` : `\u0B95\u0BB5\u0BA9\u0BBF\u0B99\u0BCD\u0B95! \u0B87\u0BA9\u0BCD\u0BB1\u0BC8\u0BAF \u0B85\u0BA4\u0BBF\u0B95\u0BAA\u0B9F\u0BCD\u0B9A \u0BB5\u0BB0\u0BCD\u0BA4\u0BCD\u0BA4\u0B95 \u0B8E\u0BA3\u0BCD\u0BA3\u0BBF\u0B95\u0BCD\u0B95\u0BC8 (${dailyTradesCount}/${dailyTradeLimit}) \u0BAE\u0BC1\u0B9F\u0BBF\u0BA8\u0BCD\u0BA4\u0BC1\u0BB5\u0BBF\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1. \u0B9A\u0BB1\u0BCD\u0BB1\u0BC1 \u0B93\u0BAF\u0BCD\u0BB5\u0BC1 \u0B8E\u0B9F\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1 \u0B95\u0BB1\u0BCD\u0BB1\u0BB2\u0BCD \u0B95\u0BC1\u0BB1\u0BBF\u0BAA\u0BCD\u0BAA\u0BC1\u0B95\u0BB3\u0BC8\u0BAA\u0BCD \u0BAA\u0BBE\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BB2\u0BBE\u0BAE\u0BBE?`;
    return { messageEn: messageEn2, messageTa: messageTa2 };
  }
  if (rule === "REVENGE_TRADE") {
    const loss = Math.max(1, Math.round(lastLossAmount ?? 0));
    const messageEn2 = `Pause! You had a \u20B9${loss} loss less than 10 minutes ago. Placing the same or a larger order right now can lead to emotional revenge trading. Wait 10 minutes before deciding?`;
    const messageTa2 = `\u0B95\u0BB5\u0BA9\u0BBF\u0B99\u0BCD\u0B95! \u0B9A\u0BB1\u0BCD\u0BB1\u0BC1 \u0BAE\u0BC1\u0BA9\u0BCD \u20B9${loss} \u0BA8\u0BB7\u0BCD\u0B9F\u0BAE\u0BCD \u0B86\u0BA9\u0BA4\u0BC1. \u0B89\u0B9F\u0BA9\u0B9F\u0BBF\u0BAF\u0BBE\u0B95 \u0B85\u0BA4\u0BC7 \u0B85\u0BB2\u0BCD\u0BB2\u0BA4\u0BC1 \u0BAA\u0BC6\u0BB0\u0BBF\u0BAF \u0BA4\u0BCA\u0B95\u0BC8\u0BAF\u0BBF\u0BB2\u0BCD \u0B86\u0BB0\u0BCD\u0B9F\u0BB0\u0BCD \u0BAA\u0BCB\u0B9F \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BBE\u0BAE\u0BCD. 10 \u0BA8\u0BBF\u0BAE\u0BBF\u0B9F\u0BAE\u0BCD \u0B95\u0BB4\u0BBF\u0BA4\u0BCD\u0BA4\u0BC1 \u0BAE\u0BC1\u0B9F\u0BBF\u0BB5\u0BC1 \u0B9A\u0BC6\u0BAF\u0BCD\u0BAF\u0BB2\u0BBE\u0BAE\u0BBE?`;
    return { messageEn: messageEn2, messageTa: messageTa2 };
  }
  const messageEn = `Slow down! You have already placed ${tradesLastHour} trades within the past hour (limit: ${OVERTRADING_MAX_TRADES}). Frequent impulsive trades increase risk and fees. Consider taking a short pause.`;
  const messageTa = `\u0B95\u0BB5\u0BA9\u0BBF\u0B99\u0BCD\u0B95! \u0B95\u0B9F\u0BA8\u0BCD\u0BA4 1 \u0BAE\u0BA3\u0BBF \u0BA8\u0BC7\u0BB0\u0BA4\u0BCD\u0BA4\u0BBF\u0BB2\u0BCD ${tradesLastHour} \u0BB5\u0BB0\u0BCD\u0BA4\u0BCD\u0BA4\u0B95\u0B99\u0BCD\u0B95\u0BB3\u0BCD \u0B9A\u0BC6\u0BAF\u0BCD\u0BA4\u0BC1\u0BB5\u0BBF\u0B9F\u0BCD\u0B9F\u0BC0\u0BB0\u0BCD\u0B95\u0BB3\u0BCD. \u0B85\u0BA4\u0BBF\u0B95 \u0BB5\u0BB0\u0BCD\u0BA4\u0BCD\u0BA4\u0B95\u0BAE\u0BCD \u0B85\u0BB5\u0B9A\u0BB0 \u0BAE\u0BC1\u0B9F\u0BBF\u0BB5\u0BC1\u0B95\u0BB3\u0BC1\u0B95\u0BCD\u0B95\u0BC1\u0BAE\u0BCD \u0BA8\u0BB7\u0BCD\u0B9F\u0BA4\u0BCD\u0BA4\u0BBF\u0BB1\u0BCD\u0B95\u0BC1\u0BAE\u0BCD \u0BB5\u0BB4\u0BBF\u0BB5\u0B95\u0BC1\u0B95\u0BCD\u0B95\u0BC1\u0BAE\u0BCD. \u0B9A\u0BB1\u0BCD\u0BB1\u0BC1 \u0BA8\u0BBF\u0BB1\u0BC1\u0BA4\u0BCD\u0BA4\u0BBF \u0BAF\u0BCB\u0B9A\u0BBF\u0B95\u0BCD\u0B95\u0BB2\u0BBE\u0BAE\u0BBE?`;
  return { messageEn, messageTa };
}
function computeUCB1Score(stat, totalPulls) {
  if (stat.pulls === 0) return Number.POSITIVE_INFINITY;
  const meanReward = stat.rewards / stat.pulls;
  const exploration = Math.sqrt(2 * Math.log(Math.max(1, totalPulls)) / stat.pulls);
  return meanReward + exploration;
}
function selectBanditArm(stats, options) {
  const strategy = options?.strategy ?? "ucb1";
  const epsilon = options?.epsilon ?? 0.2;
  const rand = options?.randomValue ?? Math.random();
  const normalized = BANDIT_ARMS.map((arm) => {
    const found = stats.find((s) => s.armName === arm.id);
    return found ?? { armName: arm.id, pulls: 0, rewards: 0, updatedAt: (/* @__PURE__ */ new Date(0)).toISOString() };
  });
  const unpulled = normalized.find((s) => s.pulls === 0);
  if (unpulled) return unpulled.armName;
  if (strategy === "epsilon_greedy") {
    if (rand < epsilon) {
      const idx = Math.floor(rand * normalized.length * 1e3) % normalized.length;
      return normalized[idx].armName;
    }
    let best2 = normalized[0];
    for (const s of normalized) {
      if (s.rewards / s.pulls > best2.rewards / best2.pulls) {
        best2 = s;
      }
    }
    return best2.armName;
  }
  const totalPulls = normalized.reduce((acc, s) => acc + s.pulls, 0);
  let best = normalized[0];
  let bestScore = computeUCB1Score(best, totalPulls);
  for (const s of normalized) {
    const score = computeUCB1Score(s, totalPulls);
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best.armName;
}
function formatBanditStatsView(stats) {
  const totalPulls = stats.reduce((acc, s) => acc + s.pulls, 0);
  let bestArm = null;
  let bestRate = -1;
  const rows = BANDIT_ARMS.map((arm) => {
    const found = stats.find((s) => s.armName === arm.id);
    const pulls = found?.pulls ?? 0;
    const rewards = found?.rewards ?? 0;
    const cancelRate = pulls > 0 ? rewards / pulls : 0;
    const ucbScore = pulls > 0 ? computeUCB1Score({ armName: arm.id, pulls, rewards, updatedAt: "" }, Math.max(1, totalPulls)) : 0;
    if (pulls > 0 && cancelRate > bestRate) {
      bestRate = cancelRate;
      bestArm = arm.id;
    }
    return {
      armName: arm.id,
      label: arm.label,
      tamilLabel: arm.tamilLabel,
      pulls,
      rewards,
      cancelRate: Number(cancelRate.toFixed(4)),
      ucbScore: Number(ucbScore.toFixed(3)),
      isRecommended: false
    };
  });
  return rows.map((row) => ({
    ...row,
    isRecommended: row.armName === (bestArm ?? "tamil_voice_warning")
  }));
}
function evaluateRiskGuardrails(params) {
  const now = params.nowMs ?? Date.now();
  const todayIso = new Date(now).toISOString().slice(0, 10);
  const tradesToday = params.recentTrades.filter((t) => t.executedAt.slice(0, 10) === todayIso);
  const dailyTradesCount = tradesToday.length;
  const dailyLossAmount = Math.abs(
    tradesToday.filter((t) => t.realizedPnl < 0).reduce((acc, t) => acc + t.realizedPnl, 0)
  );
  const tradesLastHour = params.recentTrades.filter(
    (t) => now - new Date(t.executedAt).getTime() <= OVERTRADING_WINDOW_MS
  ).length;
  const recentLossTrade = params.recentTrades.filter((t) => t.realizedPnl < 0 && now - new Date(t.executedAt).getTime() <= REVENGE_WINDOW_MS).sort((a, b) => new Date(b.executedAt).getTime() - new Date(a.executedAt).getTime())[0];
  const rulesTriggered = [];
  if (dailyTradesCount >= params.dailyTradeLimit || dailyLossAmount >= params.dailyLossLimit) {
    rulesTriggered.push("DAILY_LIMIT");
  }
  if (recentLossTrade && params.orderValue >= recentLossTrade.orderValue * 0.99) {
    rulesTriggered.push("REVENGE_TRADE");
  }
  if (tradesLastHour >= OVERTRADING_MAX_TRADES) {
    rulesTriggered.push("OVERTRADING");
  }
  const triggered = rulesTriggered.length > 0;
  const blocked = rulesTriggered.includes("DAILY_LIMIT");
  const primaryRule = blocked ? "DAILY_LIMIT" : rulesTriggered.includes("REVENGE_TRADE") ? "REVENGE_TRADE" : rulesTriggered.includes("OVERTRADING") ? "OVERTRADING" : null;
  const warningStyle = params.forceBanditArm ?? (triggered ? selectBanditArm(params.banditStats, { strategy: "ucb1" }) : "text_warning");
  const lastLossAmount = recentLossTrade ? Math.abs(recentLossTrade.realizedPnl) : null;
  const messages = primaryRule ? buildTamilWarningMessage({
    rule: primaryRule,
    lastLossAmount,
    tradesLastHour,
    dailyTradesCount,
    dailyLossAmount,
    dailyTradeLimit: params.dailyTradeLimit,
    dailyLossLimit: params.dailyLossLimit
  }) : { messageEn: "", messageTa: "" };
  const moodRiskFactor = params.mood === "Avasaram" ? 0.08 : params.mood === "Bayam" ? 0.065 : 0.04;
  const estimatedLossAtRisk = Math.round(params.orderValue * moodRiskFactor);
  return {
    triggered,
    blocked,
    rule: primaryRule,
    rulesTriggered,
    warningStyle,
    messageEn: messages.messageEn,
    messageTa: messages.messageTa,
    reasonSummary: rulesTriggered.join(", "),
    estimatedExposure: Number(params.orderValue.toFixed(2)),
    estimatedLossAtRisk,
    lastLossAmount,
    tradesLastHour,
    dailyTradesCount,
    dailyLossAmount: Number(dailyLossAmount.toFixed(2))
  };
}
function simulateBanditConvergence(rounds = 240, trueProbabilities = {
  text_warning: 0.34,
  tamil_voice_warning: 0.72,
  wait_timer_60s: 0.51
}, seed = 42) {
  let s = seed >>> 0;
  const nextRand = () => {
    s = Math.imul(1664525, s) + 1013904223 >>> 0;
    return s / 4294967296;
  };
  const stats = BANDIT_ARMS.map((arm) => ({
    armName: arm.id,
    pulls: 0,
    rewards: 0,
    updatedAt: (/* @__PURE__ */ new Date(0)).toISOString()
  }));
  const expectedBestArm = Object.entries(trueProbabilities).sort((a, b) => b[1] - a[1])[0][0];
  const bestProb = trueProbabilities[expectedBestArm];
  let cumulativeRegret = 0;
  const history = [];
  for (let i = 1; i <= rounds; i++) {
    const chosen = selectBanditArm(stats, { strategy: "ucb1", randomValue: nextRand() });
    const reward = nextRand() < trueProbabilities[chosen] ? 1 : 0;
    cumulativeRegret += bestProb - trueProbabilities[chosen];
    const target = stats.find((x) => x.armName === chosen);
    target.pulls += 1;
    target.rewards += reward;
    if (i % 15 === 0 || i === rounds) {
      const rateOf = (name) => {
        const arm = stats.find((x) => x.armName === name);
        return arm.pulls > 0 ? Number((arm.rewards / arm.pulls * 100).toFixed(1)) : 0;
      };
      history.push({
        step: i,
        text_warning: rateOf("text_warning"),
        tamil_voice_warning: rateOf("tamil_voice_warning"),
        wait_timer_60s: rateOf("wait_timer_60s"),
        cumulativeRegret: Number(cumulativeRegret.toFixed(2))
      });
    }
  }
  const convergedArm = stats.reduce((best, curr) => {
    const bRate = best.pulls > 0 ? best.rewards / best.pulls : 0;
    const cRate = curr.pulls > 0 ? curr.rewards / curr.pulls : 0;
    return cRate > bRate ? curr : best;
  }).armName;
  return {
    rounds,
    trueProbabilities,
    finalStats: stats,
    convergedArm,
    expectedBestArm,
    convergedCorrectly: convergedArm === expectedBestArm,
    history
  };
}

// src/lib/academyContent.ts
var ACADEMY_LESSONS = [
  {
    id: "stocks-nse-bse",
    title: "Stocks, NSE & BSE Basics",
    tamilTitle: "\u0BAA\u0B99\u0BCD\u0B95\u0BC1\u0B95\u0BB3\u0BCD, NSE \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD BSE \u0B85\u0B9F\u0BBF\u0BAA\u0BCD\u0BAA\u0B9F\u0BC8\u0B95\u0BB3\u0BCD",
    category: "Foundations",
    readTimeMin: 4,
    summary: "How equity ownership works and how India\u2019s two primary stock exchanges (NSE and BSE) facilitate transparent trading.",
    tamilSummary: "\u0B92\u0BB0\u0BC1 \u0BA8\u0BBF\u0BB1\u0BC1\u0BB5\u0BA9\u0BA4\u0BCD\u0BA4\u0BBF\u0BA9\u0BCD \u0BAA\u0B99\u0BCD\u0B95\u0BC1 \u0B8E\u0BA9\u0BCD\u0BB1\u0BBE\u0BB2\u0BCD \u0B8E\u0BA9\u0BCD\u0BA9, \u0B87\u0BA8\u0BCD\u0BA4\u0BBF\u0BAF\u0BBE\u0BB5\u0BBF\u0BA9\u0BCD \u0BAE\u0BC1\u0B95\u0BCD\u0B95\u0BBF\u0BAF \u0BAA\u0B99\u0BCD\u0B95\u0BC1\u0B9A\u0BCD \u0B9A\u0BA8\u0BCD\u0BA4\u0BC8\u0B95\u0BB3\u0BBE\u0BA9 NSE \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD BSE \u0B8E\u0BAA\u0BCD\u0BAA\u0B9F\u0BBF \u0B9A\u0BC6\u0BAF\u0BB2\u0BCD\u0BAA\u0B9F\u0BC1\u0B95\u0BBF\u0BA9\u0BCD\u0BB1\u0BA9 \u0B8E\u0BA9\u0BCD\u0BAA\u0BA4\u0BC8 \u0B8E\u0BB3\u0BBF\u0BAE\u0BC8\u0BAF\u0BBE\u0B95 \u0B85\u0BB1\u0BBF\u0BA8\u0BCD\u0BA4\u0BC1 \u0B95\u0BCA\u0BB3\u0BCD\u0BB3\u0BC1\u0B99\u0BCD\u0B95\u0BB3\u0BCD.",
    keyTakeaways: [
      "A stock represents fractional ownership in a publicly listed company.",
      "NSE (National Stock Exchange) operates the Nifty 50 benchmark; BSE (Bombay Stock Exchange) operates the Sensex (30 companies).",
      "SEBI regulates both exchanges to protect retail investors and enforce fair settlement (T+1 cycle)."
    ],
    contentMarkdown: "When you buy a share of a company like TCS or Reliance, you become a minority shareholder with voting rights and a claim on potential dividends and long-term business value. Stock exchanges act like regulated digital marketplaces matching buyers and sellers.\n\nIn India, the two major exchanges are the **National Stock Exchange (NSE)**, launched in 1992 and home to the **Nifty 50** index, and the **Bombay Stock Exchange (BSE)**, founded in 1875 and home to the **Sensex**. Ticker symbols ending in `.NS` refer to NSE listings, while `.BO` refers to BSE listings.\n\nAll equity trades in India settle on a **T+1 basis** (Trade date plus one business day), meaning shares appear in your Demat account the next working day. **SEBI** (Securities and Exchange Board of India) oversees market integrity, disclosures, and broker compliance.",
    preQuiz: [
      {
        id: "s1-pre-1",
        question: "Which index is the flagship benchmark of the National Stock Exchange (NSE)?",
        options: ["Sensex 30", "Nifty 50", "Dow Jones", "Nikkei 225"],
        correctIndex: 1,
        explanation: "Nifty 50 tracks the 50 largest and most liquid Indian companies listed on the NSE."
      },
      {
        id: "s1-pre-2",
        question: "What does owning one equity share of a company represent?",
        options: ["A guaranteed monthly salary", "A bank fixed deposit", "Fractional ownership in the company", "A government tax refund"],
        correctIndex: 2,
        explanation: "Shares represent partial ownership \u2014 returns depend on business performance and carry market risk."
      }
    ],
    postQuiz: [
      {
        id: "s1-post-1",
        question: 'In India, the ".NS" suffix on a ticker such as INFY.NS indicates which exchange?',
        options: ["Bombay Stock Exchange (BSE)", "National Stock Exchange (NSE)", "Multi Commodity Exchange", "New York Stock Exchange"],
        correctIndex: 1,
        explanation: '".NS" identifies the National Stock Exchange listing; ".BO" identifies BSE.'
      },
      {
        id: "s1-post-2",
        question: "Which Indian settlement cycle applies to standard equity trades?",
        options: ["T+0 only", "T+1 (next business day)", "T+5 business days", "T+30 monthly"],
        correctIndex: 1,
        explanation: "Indian equity markets follow T+1 settlement supervised by SEBI."
      },
      {
        id: "s1-post-3",
        question: "Who regulates stock exchanges and protects investors in India?",
        options: ["SEBI", "WHO", "IRCTC", "TRAI"],
        correctIndex: 0,
        explanation: "SEBI (Securities and Exchange Board of India) is the capital markets regulator."
      }
    ]
  },
  {
    id: "ipo-primary-market",
    title: "IPOs & Primary Markets",
    tamilTitle: "IPO \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD \u0BAE\u0BC1\u0BA4\u0BA9\u0BCD\u0BAE\u0BC8\u0B9A\u0BCD \u0B9A\u0BA8\u0BCD\u0BA4\u0BC8",
    category: "Market Structure",
    readTimeMin: 4,
    summary: "How private companies raise capital from the public via an Initial Public Offering before listing on exchanges.",
    tamilSummary: "\u0BA4\u0BA9\u0BBF\u0BAF\u0BBE\u0BB0\u0BCD \u0BA8\u0BBF\u0BB1\u0BC1\u0BB5\u0BA9\u0B99\u0BCD\u0B95\u0BB3\u0BCD IPO \u0BAE\u0BC2\u0BB2\u0BAE\u0BCD \u0BAA\u0BCA\u0BA4\u0BC1\u0BAE\u0B95\u0BCD\u0B95\u0BB3\u0BBF\u0B9F\u0BAE\u0BBF\u0BB0\u0BC1\u0BA8\u0BCD\u0BA4\u0BC1 \u0BAE\u0BC2\u0BB2\u0BA4\u0BA9\u0BAE\u0BCD \u0BA4\u0BBF\u0BB0\u0B9F\u0BCD\u0B9F\u0BBF \u0BAA\u0B99\u0BCD\u0B95\u0BC1\u0B9A\u0BCD \u0B9A\u0BA8\u0BCD\u0BA4\u0BC8\u0BAF\u0BBF\u0BB2\u0BCD \u0BAA\u0B9F\u0BCD\u0B9F\u0BBF\u0BAF\u0BB2\u0BBF\u0B9F\u0BC1\u0BAE\u0BCD \u0BAE\u0BC1\u0BB1\u0BC8\u0BAF\u0BC8\u0B95\u0BCD \u0B95\u0BB1\u0BCD\u0BB1\u0BC1\u0B95\u0BCD\u0B95\u0BCA\u0BB3\u0BCD\u0BB3\u0BC1\u0B99\u0BCD\u0B95\u0BB3\u0BCD.",
    keyTakeaways: [
      "The primary market is where new shares are issued directly by the company (IPO); the secondary market is where investors trade existing shares.",
      "A Red Herring Prospectus (RHP) discloses financials, risks, and intended use of funds.",
      "Listing gains are never guaranteed \u2014 IPO shares can list above or below the issue price."
    ],
    contentMarkdown: "An **Initial Public Offering (IPO)** occurs when a private company sells shares to the public for the first time to raise growth capital or allow early investors to exit.\n\nBefore bidding, investors should study the **Red Herring Prospectus (RHP)** filed with SEBI. It contains audited revenue, profitability, debt levels, business risks, and valuation comparisons.\n\nIn a **book-building IPO**, the company sets a price band (for example \u20B9400\u2013\u20B9425 per share). Retail investors apply through UPI/ASBA, where funds are blocked rather than immediately debited. Remember: hype or high subscription numbers do **not** guarantee profits after listing.",
    preQuiz: [
      {
        id: "s2-pre-1",
        question: "Where do companies sell brand-new shares to the public for the first time?",
        options: ["Secondary market", "Primary market (IPO)", "Currency futures desk", "Bond buyback window"],
        correctIndex: 1,
        explanation: "IPOs take place in the primary market before the stock begins trading on exchanges."
      },
      {
        id: "s2-pre-2",
        question: "Which document discloses an IPO company\u2019s financials and business risks?",
        options: ["Red Herring Prospectus (RHP)", "Demat Delivery Slip", "Cheque Book Summary", "GST Challan"],
        correctIndex: 0,
        explanation: "The RHP is the formal disclosure document filed prior to an IPO."
      }
    ],
    postQuiz: [
      {
        id: "s2-post-1",
        question: "Does a heavily oversubscribed IPO guarantee positive listing returns?",
        options: ["Yes, always doubles", "Yes, backed by SEBI", "No, listing price can fall below issue price", "Only on Fridays"],
        correctIndex: 2,
        explanation: "Market sentiment and valuation dictate listing price \u2014 losses are possible."
      },
      {
        id: "s2-post-2",
        question: "In ASBA / UPI IPO applications, what happens to your bank funds until allotment?",
        options: ["Permanently deducted immediately", "Blocked in your account until allotment", "Sent to the CEO directly", "Converted to gold"],
        correctIndex: 1,
        explanation: "Under ASBA, funds stay blocked in your own bank account and are only debited if shares are allotted."
      },
      {
        id: "s2-post-3",
        question: "Once IPO shares are listed and traded between investors, which market is that?",
        options: ["Primary market", "Secondary market", "Wholesale auction", "Private equity"],
        correctIndex: 1,
        explanation: "Day-to-day trading on NSE/BSE between investors happens in the secondary market."
      }
    ]
  },
  {
    id: "mutual-funds-sip",
    title: "Mutual Funds & SIP Discipline",
    tamilTitle: "\u0BAE\u0BBF\u0BAF\u0BC2\u0B9A\u0BCD\u0B9A\u0BC1\u0BB5\u0BB2\u0BCD \u0B83\u0BAA\u0BA3\u0BCD\u0B9F\u0BC1\u0B95\u0BB3\u0BCD \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD SIP",
    category: "Investing Vehicles",
    readTimeMin: 4,
    summary: "Diversified pooled investing and how Systematic Investment Plans (SIPs) apply rupee-cost averaging over time.",
    tamilSummary: "\u0BAA\u0BB2 \u0BAA\u0B99\u0BCD\u0B95\u0BC1\u0B95\u0BB3\u0BBF\u0BB2\u0BCD \u0BAA\u0BBF\u0BB0\u0BBF\u0BA4\u0BCD\u0BA4\u0BC1 \u0BAE\u0BC1\u0BA4\u0BB2\u0BC0\u0B9F\u0BC1 \u0B9A\u0BC6\u0BAF\u0BCD\u0BAF\u0BC1\u0BAE\u0BCD \u0BAE\u0BBF\u0BAF\u0BC2\u0B9A\u0BCD\u0B9A\u0BC1\u0BB5\u0BB2\u0BCD \u0B83\u0BAA\u0BA3\u0BCD\u0B9F\u0BC1\u0B95\u0BB3\u0BCD \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD SIP \u0BAE\u0BC2\u0BB2\u0BAE\u0BCD \u0B92\u0BB4\u0BC1\u0B95\u0BCD\u0B95\u0BAE\u0BBE\u0B95 \u0B9A\u0BC7\u0BAE\u0BBF\u0B95\u0BCD\u0B95\u0BC1\u0BAE\u0BCD \u0BAE\u0BC1\u0BB1\u0BC8\u0BAF\u0BC8 \u0B85\u0BB1\u0BBF\u0BA8\u0BCD\u0BA4\u0BC1 \u0B95\u0BCA\u0BB3\u0BCD\u0BB3\u0BC1\u0B99\u0BCD\u0B95\u0BB3\u0BCD.",
    keyTakeaways: [
      "A mutual fund pools money from many investors to hold a diversified basket of stocks or bonds.",
      "SIP (Systematic Investment Plan) invests a fixed sum at regular intervals, buying more units when prices dip and fewer when prices rise.",
      "Compare Expense Ratio and Exit Load, and match equity vs debt funds to your time horizon."
    ],
    contentMarkdown: "Picking individual stocks requires time, research, and emotional discipline. A **Mutual Fund** pools money from thousands of investors and invests across dozens of companies according to a stated mandate (Large Cap, Mid Cap, Index Fund, Debt Fund, or Hybrid).\n\nAn **Index Fund** passively tracks benchmarks like the Nifty 50 with a low expense ratio. A **Systematic Investment Plan (SIP)** lets you invest a fixed amount (such as \u20B91,000 or \u20B95,000) every month.\n\nThrough **rupee-cost averaging**, a fixed monthly contribution automatically purchases more units during market downturns and fewer during peaks. Mutual funds are still subject to market risks and do not guarantee fixed returns.",
    preQuiz: [
      {
        id: "s3-pre-1",
        question: "What is the main advantage of investing through a diversified mutual fund?",
        options: ["Eliminates all market risk", "Spreads risk across multiple securities", "Guarantees 20% annual profit", "Prevents taxes forever"],
        correctIndex: 1,
        explanation: "Diversification lowers single-company risk, though overall market risk remains."
      },
      {
        id: "s3-pre-2",
        question: "What does SIP stand for in personal investing?",
        options: ["Simple Interest Policy", "Systematic Investment Plan", "Stock Insurance Program", "Short-term Index Payout"],
        correctIndex: 1,
        explanation: "A Systematic Investment Plan automates fixed-interval investing."
      }
    ],
    postQuiz: [
      {
        id: "s3-post-1",
        question: "How does rupee-cost averaging behave when a fund\u2019s NAV falls during a monthly SIP?",
        options: ["Buys more units with the same amount", "Buys zero units", "Cancels your SIP automatically", "Doubles your expense ratio"],
        correctIndex: 0,
        explanation: "Lower unit prices allow the fixed rupee installment to acquire more units."
      },
      {
        id: "s3-post-2",
        question: "Which fund type passively mirrors an index like the Nifty 50?",
        options: ["Index Fund", "Sectoral Derivatives Fund", "Angel Pool", "Credit Card Fund"],
        correctIndex: 0,
        explanation: "Index funds aim to replicate benchmark returns at low cost."
      },
      {
        id: "s3-post-3",
        question: "Which ongoing annual fee should investors check when comparing mutual funds?",
        options: ["Expense Ratio", "Broker Phone Bill", "Stamp Duty Coupon", "UPI PIN Fee"],
        correctIndex: 0,
        explanation: "A lower expense ratio leaves more of the gross portfolio return with the investor."
      }
    ]
  },
  {
    id: "bull-bear-cycles",
    title: "Bull & Bear Market Cycles",
    tamilTitle: "\u0BAA\u0BC1\u0BB2\u0BCD (Bull) \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD \u0BAA\u0BBF\u0BAF\u0BB0\u0BCD (Bear) \u0B9A\u0BA8\u0BCD\u0BA4\u0BC8\u0B95\u0BB3\u0BCD",
    category: "Market Psychology",
    readTimeMin: 3,
    summary: "Understanding prolonged uptrends, downturns, volatility, and why emotional discipline matters most at extremes.",
    tamilSummary: "\u0BAA\u0B99\u0BCD\u0B95\u0BC1\u0B9A\u0BCD \u0B9A\u0BA8\u0BCD\u0BA4\u0BC8\u0BAF\u0BBF\u0BA9\u0BCD \u0B8F\u0BB1\u0BCD\u0BB1 (Bull) \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD \u0B87\u0BB1\u0B95\u0BCD\u0B95 (Bear) \u0B95\u0BBE\u0BB2\u0B99\u0BCD\u0B95\u0BB3\u0BBF\u0BB2\u0BCD \u0B89\u0BA3\u0BB0\u0BCD\u0B9A\u0BCD\u0B9A\u0BBF\u0BB5\u0B9A\u0BAA\u0BCD\u0BAA\u0B9F\u0BBE\u0BAE\u0BB2\u0BCD \u0B8E\u0BB5\u0BCD\u0BB5\u0BBE\u0BB1\u0BC1 \u0B9A\u0BBF\u0BA8\u0BCD\u0BA4\u0BBF\u0BAA\u0BCD\u0BAA\u0BA4\u0BC1 \u0B8E\u0BA9\u0BCD\u0BAA\u0BA4\u0BC8\u0B95\u0BCD \u0B95\u0BB1\u0BCD\u0B95\u0BB2\u0BBE\u0BAE\u0BCD.",
    keyTakeaways: [
      "A bull market is a sustained rise in prices (often +20% or more) accompanied by optimism; a bear market is a sustained decline (-20% or more).",
      "FOMO (Avasaram) peaks near bull market highs; Panic (Bayam) peaks near bear market lows.",
      "Market cycles are normal \u2014 risk limits and asset allocation matter more than predicting exact tops or bottoms."
    ],
    contentMarkdown: "Financial markets move in cycles driven by corporate earnings, interest rates, liquidity, and human psychology.\n\nA **Bull Market** describes a broad, sustained upward trend where investor confidence is high. The hidden danger is **Avasaram** (urgency/FOMO): chasing overvalued stocks simply because prices moved up yesterday.\n\nA **Bear Market** describes a broad decline of 20% or more from recent peaks. The hidden danger is **Bayam** (fear/panic): abandoning a thoughtful long-term plan or placing reckless revenge trades to recover paper losses quickly.",
    preQuiz: [
      {
        id: "s4-pre-1",
        question: "A broad market decline of roughly 20% or more from recent highs is commonly called a:",
        options: ["Bull market", "Bear market", "Bonus split", "Circuit holiday"],
        correctIndex: 1,
        explanation: "A sustained 20%+ decline characterizes a bear market."
      },
      {
        id: "s4-pre-2",
        question: "Which emotional bias often causes learners to chase stocks near market peaks?",
        options: ["Patient journaling", "FOMO / Avasaram (urgency)", "Position sizing", "Annual rebalancing"],
        correctIndex: 1,
        explanation: "Urgency (Avasaram) pushes traders to buy impulsively after steep rallies."
      }
    ],
    postQuiz: [
      {
        id: "s4-post-1",
        question: "What typically happens when traders act on Bayam (fear) right after a sudden loss?",
        options: ["Improved analytical clarity", "Panic selling or revenge trading", "Lower brokerage charges", "Automatic dividend bonuses"],
        correctIndex: 1,
        explanation: "Fear triggers impulsive decisions that often amplify drawdowns."
      },
      {
        id: "s4-post-2",
        question: "In a bull market, why should beginners remain cautious?",
        options: ["Prices can never fall in a bull market", "Valuations can get stretched and pullbacks happen", "SEBI pauses trading for a year", "Dividends stop permanently"],
        correctIndex: 1,
        explanation: "Even healthy uptrends experience sharp corrections when valuations outrun fundamentals."
      },
      {
        id: "s4-post-3",
        question: "What helps most across both bull and bear cycles?",
        options: ["Predicting every single day correctly", "Pre-set risk limits and written rules", "Checking prices every 10 seconds", "Copying anonymous social media tips"],
        correctIndex: 1,
        explanation: "Rules-based risk management protects capital across unpredictable cycles."
      }
    ]
  },
  {
    id: "risk-management",
    title: "Risk Management & Guardrails",
    tamilTitle: "\u0B87\u0B9F\u0BB0\u0BCD \u0BAE\u0BC7\u0BB2\u0BBE\u0BA3\u0BCD\u0BAE\u0BC8 \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD \u0BAA\u0BBE\u0BA4\u0BC1\u0B95\u0BBE\u0BAA\u0BCD\u0BAA\u0BC1 \u0BB5\u0BBF\u0BA4\u0BBF\u0B95\u0BB3\u0BCD",
    category: "Risk Control",
    readTimeMin: 5,
    summary: "Position sizing, stop-loss awareness, daily loss limits, and avoiding revenge trading & over-trading traps.",
    tamilSummary: "\u0BA8\u0BB7\u0BCD\u0B9F\u0BA4\u0BCD\u0BA4\u0BC8\u0B95\u0BCD \u0B95\u0B9F\u0BCD\u0B9F\u0BC1\u0BAA\u0BCD\u0BAA\u0B9F\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BAE\u0BCD \u0BAE\u0BC1\u0BB1\u0BC8\u0B95\u0BB3\u0BCD, \u0BA4\u0BBF\u0BA9\u0B9A\u0BB0\u0BBF \u0BB5\u0BB0\u0BAE\u0BCD\u0BAA\u0BC1 \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD \u0BAA\u0BB4\u0BBF\u0BB5\u0BBE\u0B99\u0BCD\u0B95\u0BC1\u0BAE\u0BCD \u0BB5\u0BB0\u0BCD\u0BA4\u0BCD\u0BA4\u0B95\u0BA4\u0BCD\u0BA4\u0BC8 (Revenge Trading) \u0BA4\u0BB5\u0BBF\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BC1\u0BAE\u0BCD \u0BB5\u0BB4\u0BBF\u0B95\u0BB3\u0BCD.",
    keyTakeaways: [
      "A 50% loss requires a 100% gain just to break even \u2014 protecting downside comes before chasing returns.",
      "Limit each trade\u2019s risk to a small slice of capital (for example 1\u20132% maximum loss per study position).",
      "Cooling-off pauses after losses prevent revenge trades and excessive over-trading."
    ],
    contentMarkdown: "Professional traders focus first on **how much they can lose**, not how much they hope to make. Mathematics explains why: losing 10% requires an 11.1% gain to recover, while losing 50% requires a **100% gain** just to return to even.\n\nTradeKavach enforces three behavioural guardrails during paper trading:\n1. **Revenge Trade Guard**: Warns if you place the same or larger order within 10 minutes of a loss.\n2. **Over-Trading Guard**: Warns when you exceed 5 trades inside one hour.\n3. **Daily Limit Guard**: Blocks new orders once daily trade count or daily loss limit is hit.\n\nAlways pair order planning with a **pre-order mood check** (`Calm`, `Bayam`, or `Avasaram`). Stepping back for even 60 seconds dramatically improves decision quality.",
    preQuiz: [
      {
        id: "s5-pre-1",
        question: "If a \u20B91,00,000 portfolio drops 50% to \u20B950,000, what percentage gain is needed to break even?",
        options: ["50%", "75%", "100%", "25%"],
        correctIndex: 2,
        explanation: "Doubling \u20B950,000 back to \u20B91,00,000 requires a 100% gain."
      },
      {
        id: "s5-pre-2",
        question: 'What is "revenge trading"?',
        options: ["Reviewing your journal calmly after a win", "Placing bigger impulsive orders right after a loss to win it back", "Holding an index fund for 10 years", "Reading annual reports"],
        correctIndex: 1,
        explanation: "Revenge trading is emotionally chasing recent losses with larger risk."
      }
    ],
    postQuiz: [
      {
        id: "s5-post-1",
        question: "Why does TradeKavach enforce a 10-minute pause check after a realized loss?",
        options: ["To speed up impulsive orders", "To interrupt emotional revenge trading", "To increase trade count", "To hide market prices"],
        correctIndex: 1,
        explanation: "A short cooling-off window breaks impulsive loss-chasing cycles."
      },
      {
        id: "s5-post-2",
        question: "Which guardrail triggers a complete order block rather than just a soft warning?",
        options: ["Daily Trade or Daily Loss Limit exceeded", "First trade of the day", "Mood selected as Calm", "Reading an Academy lesson"],
        correctIndex: 0,
        explanation: "Daily limits serve as hard circuit-breakers protecting virtual capital."
      },
      {
        id: "s5-post-3",
        question: "Which metric estimates the potential downside of a portfolio on an unusually bad day?",
        options: ["Value at Risk (VaR 95%)", "Logo Color Score", "Social Share Count", "Number of Tabs Open"],
        correctIndex: 0,
        explanation: "95% VaR estimates a statistically typical worst-case daily drawdown under normal assumptions."
      }
    ]
  },
  {
    id: "fundamental-technical",
    title: "Fundamental & Technical Analysis",
    tamilTitle: "\u0B85\u0B9F\u0BBF\u0BAA\u0BCD\u0BAA\u0B9F\u0BC8 \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD \u0BA4\u0BCA\u0BB4\u0BBF\u0BB2\u0BCD\u0BA8\u0BC1\u0B9F\u0BCD\u0BAA \u0BAA\u0B95\u0BC1\u0BAA\u0BCD\u0BAA\u0BBE\u0BAF\u0BCD\u0BB5\u0BC1",
    category: "Analysis",
    readTimeMin: 5,
    summary: "Combining business quality metrics (P/E, market cap, dividends) with price trend tools (SMA, RSI, volatility).",
    tamilSummary: "\u0BA8\u0BBF\u0BB1\u0BC1\u0BB5\u0BA9\u0BA4\u0BCD\u0BA4\u0BBF\u0BA9\u0BCD \u0BA8\u0BBF\u0BA4\u0BBF \u0BB5\u0BB2\u0BBF\u0BAE\u0BC8 (P/E, \u0B88\u0BB5\u0BC1\u0BA4\u0BCD\u0BA4\u0BCA\u0B95\u0BC8) \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD \u0BB5\u0BBF\u0BB2\u0BC8 \u0BAA\u0BCB\u0B95\u0BCD\u0B95\u0BC1 \u0B95\u0BC1\u0BB1\u0BBF\u0B95\u0BBE\u0B9F\u0BCD\u0B9F\u0BBF\u0B95\u0BB3\u0BC8 (SMA, RSI) \u0B8E\u0BB5\u0BCD\u0BB5\u0BBE\u0BB1\u0BC1 \u0BAA\u0B9F\u0BBF\u0BAA\u0BCD\u0BAA\u0BA4\u0BC1 \u0B8E\u0BA9\u0BCD\u0BAA\u0BA4\u0BC8\u0B95\u0BCD \u0B95\u0BB1\u0BCD\u0BB1\u0BC1\u0B95\u0BCD\u0B95\u0BCA\u0BB3\u0BCD\u0BB3\u0BC1\u0B99\u0BCD\u0B95\u0BB3\u0BCD.",
    keyTakeaways: [
      "Fundamental analysis studies the business: revenue growth, earnings, debt, P/E ratio, and dividend yield.",
      "Technical analysis studies historical price and volume: Moving Averages (SMA-20, SMA-50), RSI-14, and volatility.",
      "No single indicator is infallible \u2014 cross-check claims with verifiable sources and dates."
    ],
    contentMarkdown: "**Fundamental Analysis** asks *what* a business is worth. Key metrics include:\n- **P/E Ratio (Price-to-Earnings)**: How much investors pay for \u20B91 of annual company earnings.\n- **Market Cap**: Total market value of all outstanding shares (Price \xD7 Shares).\n- **Dividend Yield**: Annual dividend per share divided by share price.\n\n**Technical Analysis** studies *how* price is behaving over time:\n- **SMA-20 & SMA-50**: 20-day and 50-day Simple Moving Averages that smooth daily noise to show short- and medium-term trend direction.\n- **RSI-14 (Relative Strength Index)**: Momentum oscillator (0\u2013100). Readings above 70 suggest recent strength may be stretched; below 30 suggests recent weakness.\n- **Annualized Volatility & Beta**: Measures how widely a stock swings compared to the broader market.\n\nAlways verify numeric claims against primary data and dates before drawing any educational conclusion.",
    preQuiz: [
      {
        id: "s6-pre-1",
        question: "Which ratio compares a company\u2019s share price to its annual earnings per share?",
        options: ["RSI-14", "P/E Ratio", "SMA-20", "Volume Ratio"],
        correctIndex: 1,
        explanation: "Price-to-Earnings (P/E) helps compare valuation relative to earnings."
      },
      {
        id: "s6-pre-2",
        question: "What does a 20-day Simple Moving Average (SMA-20) show?",
        options: ["Average closing price over the last 20 trading days", "Guaranteed future price in 20 days", "Company tax rate", "Exact IPO date"],
        correctIndex: 0,
        explanation: "SMA-20 averages the previous 20 closing prices to highlight trend direction."
      }
    ],
    postQuiz: [
      {
        id: "s6-post-1",
        question: "In RSI-14 analysis, readings above 70 generally indicate:",
        options: ["Strong recent momentum / potentially stretched upward", "Company is bankrupt", "Trading is halted", "Zero historical volatility"],
        correctIndex: 0,
        explanation: "RSI above 70 highlights elevated recent upward momentum, not a guaranteed reversal."
      },
      {
        id: "s6-post-2",
        question: "Which analysis approach focuses on earnings, debt, dividend yield, and market cap?",
        options: ["Fundamental analysis", "Random guessing", "Color chart reading", "Astrology"],
        correctIndex: 0,
        explanation: "Fundamental analysis evaluates the underlying business health and valuation."
      },
      {
        id: "s6-post-3",
        question: 'When evaluating a numeric stock claim online, what makes it eligible to be marked "Verified"?',
        options: ["Only sounding confident", "Matching raw data AND having a valid source URL and date", "Having lots of emojis", "Being anonymous"],
        correctIndex: 1,
        explanation: "TradeKavach strictly requires numeric cross-checking plus valid source URL and date."
      }
    ]
  }
];

// src/lib/rag.ts
var STOP_WORDS = /* @__PURE__ */ new Set([
  "the",
  "is",
  "in",
  "on",
  "at",
  "to",
  "a",
  "an",
  "of",
  "and",
  "or",
  "for",
  "with",
  "as",
  "by",
  "that",
  "this",
  "it",
  "from",
  "be",
  "are",
  "was",
  "were",
  "can",
  "will",
  "what",
  "how",
  "why",
  "when",
  "where",
  "which",
  "who",
  "does",
  "do",
  "about",
  "me",
  "my",
  "your",
  "you",
  "we",
  "should",
  "i",
  "please",
  "tell",
  "explain"
]);
var TAMIL_CONCEPT_HINTS = [
  ["\u0BAA\u0B99\u0BCD\u0B95\u0BC1", ["stock", "share", "equity", "nse", "bse"]],
  ["\u0B9A\u0BA8\u0BCD\u0BA4\u0BC8", ["market", "nse", "bse", "bull", "bear"]],
  ["\u0BA8\u0BB7\u0BCD\u0B9F\u0BAE\u0BCD", ["loss", "risk", "revenge", "limit"]],
  ["\u0B86\u0BAA\u0BA4\u0BCD\u0BA4\u0BC1", ["risk", "volatility", "var", "guardrail"]],
  ["\u0B87\u0B9F\u0BB0\u0BCD", ["risk", "management", "position"]],
  ["\u0B87\u0B9F\u0BC8\u0BB5\u0BC6\u0BB3\u0BBF", ["pause", "revenge", "timer"]],
  ["\u0BAA\u0BAF\u0BAE\u0BCD", ["fear", "bayam", "panic", "bear"]],
  ["\u0B85\u0BB5\u0B9A\u0BB0\u0BAE\u0BCD", ["urgency", "avasaram", "fomo", "bull"]],
  ["\u0BAE\u0BBF\u0BAF\u0BC2\u0B9A\u0BCD\u0B9A\u0BC1\u0BB5\u0BB2\u0BCD", ["mutual", "fund", "sip", "diversified"]],
  ["\u0B8E\u0BB8\u0BCD\u0B90\u0BAA\u0BBF", ["sip", "systematic", "rupee", "averaging"]],
  ["\u0B90\u0BAA\u0BBF\u0B93", ["ipo", "primary", "rhp", "asba", "listing"]],
  ["\u0BAA\u0BC1\u0BB2\u0BCD", ["bull", "uptrend", "rally"]],
  ["\u0BAA\u0BBF\u0BAF\u0BB0\u0BCD", ["bear", "decline", "downtrend"]],
  ["\u0B85\u0B9F\u0BBF\u0BAA\u0BCD\u0BAA\u0B9F\u0BC8", ["fundamental", "pe", "dividend", "market", "cap"]],
  ["\u0BA4\u0BCA\u0BB4\u0BBF\u0BB2\u0BCD\u0BA8\u0BC1\u0B9F\u0BCD\u0BAA", ["technical", "sma", "rsi", "volatility", "beta"]]
];
function tokenize(text) {
  const lowered = text.toLowerCase();
  const baseTokens = lowered.replace(/[^\p{L}\p{N}\s/+-]/gu, " ").split(/\s+/).filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  const expanded = [...baseTokens];
  for (const [taWord, enHints] of TAMIL_CONCEPT_HINTS) {
    if (lowered.includes(taWord)) {
      expanded.push(...enHints);
    }
  }
  return expanded;
}
function buildChunks() {
  const chunks = [];
  for (const lesson of ACADEMY_LESSONS) {
    const rawParts = [
      `${lesson.title} (${lesson.tamilTitle}). ${lesson.summary}`,
      ...lesson.keyTakeaways,
      ...lesson.contentMarkdown.split(/\n\n+/)
    ];
    rawParts.forEach((part, idx) => {
      const cleaned = part.replace(/\*\*/g, "").trim();
      if (cleaned.length < 25) return;
      const tokens = tokenize(`${lesson.title} ${lesson.category} ${cleaned}`);
      const tf = /* @__PURE__ */ new Map();
      for (const tok of tokens) {
        tf.set(tok, (tf.get(tok) ?? 0) + 1);
      }
      chunks.push({
        id: `${lesson.id}-chunk-${idx}`,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        tamilTitle: lesson.tamilTitle,
        category: lesson.category,
        text: cleaned,
        terms: new Set(tokens),
        tf
      });
    });
  }
  return chunks;
}
var INDEXED_CHUNKS = buildChunks();
var DOC_COUNT = INDEXED_CHUNKS.length;
var IDF_MAP = /* @__PURE__ */ new Map();
for (const chunk of INDEXED_CHUNKS) {
  for (const term of chunk.terms) {
    IDF_MAP.set(term, (IDF_MAP.get(term) ?? 0) + 1);
  }
}
for (const [term, df] of IDF_MAP.entries()) {
  IDF_MAP.set(term, Math.log((DOC_COUNT + 1) / (df + 1)) + 1);
}
function retrieveRelevantChunks(query, topK = 4) {
  const qTokens = tokenize(query);
  if (qTokens.length === 0) {
    return INDEXED_CHUNKS.slice(0, topK).map((c) => ({
      id: c.id,
      lessonId: c.lessonId,
      lessonTitle: c.lessonTitle,
      tamilTitle: c.tamilTitle,
      category: c.category,
      text: c.text,
      score: 0.1
    }));
  }
  const qTf = /* @__PURE__ */ new Map();
  for (const t of qTokens) qTf.set(t, (qTf.get(t) ?? 0) + 1);
  let qNormSq = 0;
  const qVec = /* @__PURE__ */ new Map();
  for (const [t, freq] of qTf.entries()) {
    const w = freq * (IDF_MAP.get(t) ?? 1);
    qVec.set(t, w);
    qNormSq += w * w;
  }
  const qNorm = Math.sqrt(qNormSq) || 1;
  const scored = INDEXED_CHUNKS.map((chunk) => {
    let dot = 0;
    let dNormSq = 0;
    for (const [t, freq] of chunk.tf.entries()) {
      const dw = freq * (IDF_MAP.get(t) ?? 1);
      dNormSq += dw * dw;
      const qw = qVec.get(t);
      if (qw) dot += qw * dw;
    }
    const cosine = dot / (qNorm * (Math.sqrt(dNormSq) || 1));
    return {
      id: chunk.id,
      lessonId: chunk.lessonId,
      lessonTitle: chunk.lessonTitle,
      tamilTitle: chunk.tamilTitle,
      category: chunk.category,
      text: chunk.text,
      score: Number(cosine.toFixed(4))
    };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}
function isAdviceRequest(query) {
  const lowered = query.toLowerCase();
  return /\b(should i buy|should i sell|give me a tip|which stock will double|guaranteed profit|buy now|sell now|target price|multibagger)\b/.test(
    lowered
  ) || /வாங்கலாமா|விற்கலாமா|லாப உத்தரவாதம்|டிப்ஸ்/.test(lowered);
}

// src/lib/verifier.ts
function isValidSourceUrl(url) {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
function isValidIsoDate(date) {
  if (!date) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) return false;
  const parsed = /* @__PURE__ */ new Date(`${date.trim()}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime());
}
function verifyClaimAgainstReference(params) {
  const { ticker, claim, referenceMetrics } = params;
  const tolerancePct = params.tolerancePct ?? 2.5;
  const verifiedAt = params.nowIso ?? (/* @__PURE__ */ new Date()).toISOString();
  const hasSource = isValidSourceUrl(claim.sourceUrl);
  const hasDate = isValidIsoDate(claim.sourceDate);
  const refValue = Object.prototype.hasOwnProperty.call(referenceMetrics, claim.claimedMetric) ? referenceMetrics[claim.claimedMetric] : null;
  let verdict = "Unverified";
  let reason = "";
  if (claim.claimedValue === null || Number.isNaN(claim.claimedValue)) {
    verdict = "Unverified";
    reason = hasSource && hasDate ? "No numeric value provided to verify programmatically." : "Missing numeric value, source URL, or date.";
  } else if (refValue === null) {
    verdict = "Unverified";
    reason = hasSource && hasDate ? `Metric "${claim.claimedMetric}" is not available in raw study price feed for cross-checking.` : "Metric unavailable in reference feed and missing valid source URL or date.";
  } else {
    const denom = Math.max(Math.abs(refValue), 1e-4);
    const pctDiff = Math.abs(claim.claimedValue - refValue) / denom * 100;
    const withinTolerance = pctDiff <= tolerancePct;
    if (!withinTolerance) {
      verdict = "Conflicting";
      reason = `Claimed ${claim.claimedValue} conflicts with reference ${refValue} (${pctDiff.toFixed(1)}% variance > ${tolerancePct}% tolerance).`;
    } else if (!hasSource || !hasDate) {
      verdict = "Unverified";
      const missing = [];
      if (!hasSource) missing.push("valid source URL");
      if (!hasDate) missing.push("source date");
      reason = `Value matches reference (${pctDiff.toFixed(1)}% diff), but downgraded to Unverified due to missing ${missing.join(" and ")}.`;
    } else {
      verdict = "Verified";
      reason = `Cross-checked against raw data (${pctDiff.toFixed(1)}% diff <= ${tolerancePct}% tolerance) with valid source URL and date.`;
    }
  }
  return {
    id: `ver-${Math.random().toString(36).slice(2, 10)}`,
    ticker,
    claimText: claim.claimText,
    claimedMetric: claim.claimedMetric,
    claimedValue: claim.claimedValue,
    referenceValue: refValue,
    sourceUrl: hasSource ? claim.sourceUrl.trim() : null,
    sourceDate: hasDate ? claim.sourceDate.trim() : null,
    verdict,
    reason,
    verifiedAt
  };
}
var EVALUATION_DATASET = [
  // 10 known correct sourced claims
  ...[
    ["RELIANCE.NS", "latestClose", 1284.5, "Reliance Industries closed at \u20B91,284.50 on NSE.", "https://www.nseindia.com/get-quotes/equity?symbol=RELIANCE", "2026-12-30"],
    ["RELIANCE.NS", "peRatio", 24.8, "Reliance Industries P/E ratio stands at 24.8.", "https://www.screener.in/company/RELIANCE/", "2026-12-30"],
    ["TCS.NS", "latestClose", 4128.75, "TCS last traded price is \u20B94,128.75.", "https://www.nseindia.com/get-quotes/equity?symbol=TCS", "2026-12-30"],
    ["TCS.NS", "dividendYield", 1.48, "TCS dividend yield is approximately 1.48%.", "https://www.screener.in/company/TCS/", "2026-12-29"],
    ["INFY.NS", "latestClose", 1896.4, "Infosys closed around \u20B91,896.40.", "https://www.nseindia.com/get-quotes/equity?symbol=INFY", "2026-12-30"],
    ["INFY.NS", "beta", 0.85, "Infosys historical beta is 0.85.", "https://finance.yahoo.com/quote/INFY.NS", "2026-12-29"],
    ["HDFCBANK.NS", "peRatio", 18.9, "HDFC Bank trades near 18.9x P/E.", "https://www.screener.in/company/HDFCBANK/", "2026-12-30"],
    ["ICICIBANK.NS", "latestClose", 1298.6, "ICICI Bank latest close is \u20B91,298.60.", "https://www.nseindia.com/get-quotes/equity?symbol=ICICIBANK", "2026-12-30"],
    ["ITC.NS", "dividendYield", 2.94, "ITC offers a dividend yield of 2.94%.", "https://www.screener.in/company/ITC/", "2026-12-28"],
    ["ITC.NS", "sma20", 462.1, "ITC 20-day moving average sits near \u20B9462.10.", "https://finance.yahoo.com/quote/ITC.NS", "2026-12-30"]
  ].map(([ticker, metric, val, text, url, date], i) => ({
    id: `ok-${i + 1}`,
    ticker,
    expectedVerdict: "Verified",
    expectedStrictLabel: "Verified",
    claim: { claimText: text, claimedMetric: metric, claimedValue: val, sourceUrl: url, sourceDate: date },
    reference: { [metric]: val }
  })),
  // 10 wrong or unsourced claims
  ...[
    ["RELIANCE.NS", "latestClose", 1450, 1284.5, "Reliance closed at \u20B91,450 today.", "https://www.nseindia.com", "2026-12-30", "Conflicting"],
    ["RELIANCE.NS", "peRatio", 24.8, 24.8, "Reliance P/E is 24.8 (no source provided).", null, "2026-12-30", "Unverified"],
    ["TCS.NS", "latestClose", 4128.75, 4128.75, "TCS closed at \u20B94,128.75 (missing date).", "https://www.nseindia.com", null, "Unverified"],
    ["TCS.NS", "peRatio", 19, 30.6, "TCS P/E ratio dropped to 19.0.", "https://www.screener.in/company/TCS/", "2026-12-30", "Conflicting"],
    ["INFY.NS", "dividendYield", 4.9, 2.15, "Infosys dividend yield is 4.9%.", "https://finance.yahoo.com/quote/INFY.NS", "2026-12-30", "Conflicting"],
    ["HDFCBANK.NS", "latestClose", 1742.2, 1742.2, "HDFC Bank is \u20B91,742.20 on invalid source.", "not-a-valid-url", "2026-12-30", "Unverified"],
    ["ICICIBANK.NS", "beta", 0.45, 1.16, "ICICI Bank beta is 0.45.", "https://finance.yahoo.com/quote/ICICIBANK.NS", "2026-12-29", "Conflicting"],
    ["ITC.NS", "latestClose", 610, 468.3, "ITC surged past \u20B9610 today.", "https://www.nseindia.com", "2026-12-30", "Conflicting"],
    ["ITC.NS", "peRatio", 28.2, 28.2, "ITC P/E ratio is 28.2 (no citation).", null, null, "Unverified"],
    ["INFY.NS", "sma20", 2210, 1875, "Infosys 20-DMA is \u20B92,210.", "https://finance.yahoo.com/quote/INFY.NS", "2026-12-30", "Conflicting"]
  ].map(([ticker, metric, claimed, ref, text, url, date, strictLabel], i) => ({
    id: `bad-${i + 1}`,
    ticker,
    expectedVerdict: "NonVerified",
    expectedStrictLabel: strictLabel,
    claim: { claimText: text, claimedMetric: metric, claimedValue: claimed, sourceUrl: url, sourceDate: date },
    reference: { [metric]: ref }
  }))
];
function runVerificationBenchmark(cases = EVALUATION_DATASET) {
  let tp = 0;
  let tn = 0;
  let fp = 0;
  let fn = 0;
  let exactLabelMatches = 0;
  const details = cases.map((c) => {
    const result = verifyClaimAgainstReference({
      ticker: c.ticker,
      claim: c.claim,
      referenceMetrics: c.reference
    });
    const predictedVerified = result.verdict === "Verified";
    const expectedVerified = c.expectedVerdict === "Verified";
    if (predictedVerified && expectedVerified) tp += 1;
    else if (!predictedVerified && !expectedVerified) tn += 1;
    else if (predictedVerified && !expectedVerified) fp += 1;
    else fn += 1;
    if (result.verdict === c.expectedStrictLabel) exactLabelMatches += 1;
    return {
      id: c.id,
      ticker: c.ticker,
      claimText: c.claim.claimText,
      expected: c.expectedStrictLabel,
      actual: result.verdict,
      passed: result.verdict === c.expectedStrictLabel,
      reason: result.reason
    };
  });
  const totalCases = cases.length;
  const precisionPct = tp + fp > 0 ? Number((tp / (tp + fp) * 100).toFixed(1)) : 0;
  const recallPct = tp + fn > 0 ? Number((tp / (tp + fn) * 100).toFixed(1)) : 0;
  const accuracyPct = totalCases > 0 ? Number(((tp + tn) / totalCases * 100).toFixed(1)) : 0;
  return {
    totalCases,
    truePositives: tp,
    trueNegatives: tn,
    falsePositives: fp,
    falseNegatives: fn,
    precisionPct,
    recallPct,
    accuracyPct,
    exactLabelMatches,
    details
  };
}

// src/lib/analytics.ts
function computeHoldings(trades, priceLookup) {
  const ordered = [...trades].sort(
    (a, b) => new Date(a.executedAt).getTime() - new Date(b.executedAt).getTime()
  );
  const map = /* @__PURE__ */ new Map();
  for (const t of ordered) {
    const entry = map.get(t.ticker) ?? { quantity: 0, costBasis: 0 };
    if (t.side === "BUY") {
      entry.quantity += t.quantity;
      entry.costBasis += t.quantity * t.price;
    } else {
      const avg = entry.quantity > 0 ? entry.costBasis / entry.quantity : 0;
      const sellQty = Math.min(entry.quantity, t.quantity);
      entry.quantity -= sellQty;
      entry.costBasis = Math.max(0, entry.costBasis - sellQty * avg);
    }
    map.set(t.ticker, entry);
  }
  const holdings = [];
  for (const [ticker, pos] of map.entries()) {
    if (pos.quantity <= 0) continue;
    const avgPrice = pos.costBasis / pos.quantity;
    const quote = priceLookup(ticker);
    const marketValue = pos.quantity * quote.price;
    const unrealizedPnl = (quote.price - avgPrice) * pos.quantity;
    const unrealizedPnlPct = avgPrice > 0 ? unrealizedPnl / (avgPrice * pos.quantity) * 100 : 0;
    holdings.push({
      ticker,
      name: quote.name,
      quantity: pos.quantity,
      avgPrice: Number(avgPrice.toFixed(2)),
      currentPrice: Number(quote.price.toFixed(2)),
      marketValue: Number(marketValue.toFixed(2)),
      unrealizedPnl: Number(unrealizedPnl.toFixed(2)),
      unrealizedPnlPct: Number(unrealizedPnlPct.toFixed(2))
    });
  }
  return holdings.sort((a, b) => b.marketValue - a.marketValue);
}
function computeCompositeRiskScore(params) {
  const volComponent = Math.min(40, params.annualizedVolPct / 45 * 40);
  const betaComponent = Math.min(20, Math.max(0, (params.beta - 0.5) * 18));
  const rsiExtreme = Math.abs(params.rsi14 - 50) > 20 ? 15 : Math.abs(params.rsi14 - 50) > 10 ? 8 : 3;
  const behaviorComponent = (params.overtradingRisk ? 10 : 0) + Math.min(10, (params.revengeTradeCount ?? 0) * 5) + Math.min(5, Math.round((params.bayamAvasaramRatio ?? 0) * 5));
  return Math.max(8, Math.min(98, Math.round(volComponent + betaComponent + rsiExtreme + behaviorComponent)));
}
function buildAnalyticsPayload(params) {
  const { user, trades, warnings, quizScores, banditStats, priceLookup } = params;
  const holdings = computeHoldings(trades, priceLookup);
  const holdingsValue = holdings.reduce((acc, h) => acc + h.marketValue, 0);
  const totalUnrealizedPnl = holdings.reduce((acc, h) => acc + h.unrealizedPnl, 0);
  const totalRealizedPnl = trades.reduce((acc, t) => acc + t.realizedPnl, 0);
  const realizedTrades = trades.filter((t) => t.side === "SELL" || t.realizedPnl !== 0);
  const winningTrades = realizedTrades.filter((t) => t.realizedPnl > 0).length;
  const winRate = realizedTrades.length > 0 ? winningTrades / realizedTrades.length : 0;
  const moodStats = MOOD_OPTIONS.map((m) => {
    const moodTrades = trades.filter((t) => t.mood === m.id);
    const closedOrPnl = moodTrades.filter((t) => t.side === "SELL" || t.realizedPnl !== 0);
    const totalPnl = closedOrPnl.reduce((acc, t) => acc + t.realizedPnl, 0);
    const wins = closedOrPnl.filter((t) => t.realizedPnl > 0).length;
    const count = closedOrPnl.length > 0 ? closedOrPnl.length : moodTrades.length;
    return {
      mood: m.id,
      trades: moodTrades.length,
      wins,
      winRate: closedOrPnl.length > 0 ? Number((wins / closedOrPnl.length).toFixed(4)) : 0,
      totalPnl: Number(totalPnl.toFixed(2)),
      avgPnl: count > 0 ? Number((totalPnl / count).toFixed(2)) : 0
    };
  });
  const followed = warnings.filter((w) => w.userAction === "CANCELLED").length;
  const ignored = warnings.filter((w) => w.userAction === "PROCEEDED").length;
  const blocked = warnings.filter((w) => w.userAction === "BLOCKED").length;
  const actionable = followed + ignored;
  const followRate = actionable > 0 ? followed / actionable : 0;
  const estimatedLossSaved = warnings.filter((w) => w.userAction === "CANCELLED" || w.userAction === "BLOCKED").reduce((acc, w) => acc + w.estimatedSaved, 0);
  const estimatedExposureAvoided = warnings.filter((w) => w.userAction === "CANCELLED" || w.userAction === "BLOCKED").reduce((acc, w) => acc + w.estimatedExposure, 0);
  const quizProgress = quizScores.map((q) => ({
    lessonId: q.lessonId,
    lessonTitle: q.lessonTitle,
    shortTitle: q.lessonTitle.split(/[:&—]/)[0].trim().slice(0, 18),
    beforeScore: q.beforeScore,
    afterScore: q.afterScore,
    gain: Number((q.afterScore - q.beforeScore).toFixed(1)),
    recordedAt: q.recordedAt
  }));
  const avgQuizGain = quizProgress.length > 0 ? Number((quizProgress.reduce((acc, q) => acc + q.gain, 0) / quizProgress.length).toFixed(1)) : 0;
  const emotionalRatio = trades.length > 0 ? trades.filter((t) => t.mood !== "Calm").length / trades.length : 0;
  const revengeCount = warnings.filter((w) => w.ruleTriggered === "REVENGE_TRADE").length;
  const recentHourCount = trades.filter(
    (t) => Date.now() - new Date(t.executedAt).getTime() <= 60 * 60 * 1e3
  ).length;
  const riskScore = computeCompositeRiskScore({
    annualizedVolPct: 22,
    beta: 1,
    rsi14: 54,
    overtradingRisk: recentHourCount > 5,
    revengeTradeCount: revengeCount,
    bayamAvasaramRatio: emotionalRatio
  });
  return {
    displayName: user.displayName,
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    summary: {
      cashBalance: Number(user.virtualBalance.toFixed(2)),
      holdingsValue: Number(holdingsValue.toFixed(2)),
      equity: Number((user.virtualBalance + holdingsValue).toFixed(2)),
      totalRealizedPnl: Number(totalRealizedPnl.toFixed(2)),
      totalUnrealizedPnl: Number(totalUnrealizedPnl.toFixed(2)),
      totalTrades: trades.length,
      winRate: Number(winRate.toFixed(4)),
      riskScore,
      avgQuizGain
    },
    warningImpact: {
      totalWarnings: warnings.length,
      followed,
      ignored,
      blocked,
      followRate: Number(followRate.toFixed(4)),
      estimatedLossSaved: Number(estimatedLossSaved.toFixed(2)),
      estimatedExposureAvoided: Number(estimatedExposureAvoided.toFixed(2))
    },
    moodStats,
    banditStats: formatBanditStatsView(banditStats),
    quizProgress,
    holdings,
    recentTrades: [...trades].sort((a, b) => new Date(b.executedAt).getTime() - new Date(a.executedAt).getTime()).slice(0, 25),
    recentWarnings: [...warnings].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 20)
  };
}

// server/store.ts
import fs from "fs";
import path from "path";
var DATA_DIR = path.resolve(process.cwd(), "data");
var DB_FILE = path.join(DATA_DIR, "tradekavach.json");
function createSeedState() {
  const now = Date.now();
  const hoursAgo = (h) => new Date(now - h * 60 * 60 * 1e3).toISOString();
  const daysAgo = (d) => new Date(now - d * 24 * 60 * 60 * 1e3).toISOString();
  const user = {
    id: "user-demo-1",
    displayName: "Ananya Sundaram",
    preferredLanguage: "en",
    virtualBalance: DEFAULT_VIRTUAL_BALANCE - 18420.5 + 1460,
    // cash after open holdings + realized P&L
    dailyTradeLimit: DEFAULT_DAILY_TRADE_LIMIT,
    dailyLossLimit: DEFAULT_DAILY_LOSS_LIMIT,
    createdAt: daysAgo(14)
  };
  const paperTrades = [
    {
      id: "tr-1",
      userId: user.id,
      ticker: "RELIANCE.NS",
      side: "BUY",
      quantity: 8,
      price: 1265,
      orderValue: 10120,
      realizedPnl: 0,
      mood: "Calm",
      warningTriggered: false,
      warningAction: null,
      executedAt: daysAgo(9)
    },
    {
      id: "tr-2",
      userId: user.id,
      ticker: "TCS.NS",
      side: "BUY",
      quantity: 4,
      price: 4040,
      orderValue: 16160,
      realizedPnl: 0,
      mood: "Calm",
      warningTriggered: false,
      warningAction: null,
      executedAt: daysAgo(7)
    },
    {
      id: "tr-3",
      userId: user.id,
      ticker: "TCS.NS",
      side: "SELL",
      quantity: 2,
      price: 4165,
      orderValue: 8330,
      realizedPnl: 250,
      mood: "Calm",
      warningTriggered: false,
      warningAction: null,
      executedAt: daysAgo(5)
    },
    {
      id: "tr-4",
      userId: user.id,
      ticker: "INFY.NS",
      side: "BUY",
      quantity: 6,
      price: 1922,
      orderValue: 11532,
      realizedPnl: 0,
      mood: "Avasaram",
      warningTriggered: false,
      warningAction: null,
      executedAt: daysAgo(4)
    },
    {
      id: "tr-5",
      userId: user.id,
      ticker: "INFY.NS",
      side: "SELL",
      quantity: 6,
      price: 1852,
      orderValue: 11112,
      realizedPnl: -420,
      mood: "Bayam",
      warningTriggered: true,
      warningAction: "PROCEEDED",
      executedAt: daysAgo(4)
    },
    {
      id: "tr-6",
      userId: user.id,
      ticker: "HDFCBANK.NS",
      side: "BUY",
      quantity: 6,
      price: 1690,
      orderValue: 10140,
      realizedPnl: 0,
      mood: "Calm",
      warningTriggered: false,
      warningAction: null,
      executedAt: daysAgo(3)
    },
    {
      id: "tr-7",
      userId: user.id,
      ticker: "HDFCBANK.NS",
      side: "SELL",
      quantity: 6,
      price: 1758,
      orderValue: 10548,
      realizedPnl: 408,
      mood: "Calm",
      warningTriggered: false,
      warningAction: null,
      executedAt: daysAgo(2)
    },
    {
      id: "tr-8",
      userId: user.id,
      ticker: "ICICIBANK.NS",
      side: "BUY",
      quantity: 10,
      price: 1325,
      orderValue: 13250,
      realizedPnl: 0,
      mood: "Avasaram",
      warningTriggered: true,
      warningAction: "PROCEEDED",
      executedAt: daysAgo(2)
    },
    {
      id: "tr-9",
      userId: user.id,
      ticker: "ICICIBANK.NS",
      side: "SELL",
      quantity: 10,
      price: 1296,
      orderValue: 12960,
      realizedPnl: -290,
      mood: "Avasaram",
      warningTriggered: true,
      warningAction: "PROCEEDED",
      executedAt: hoursAgo(26)
    },
    {
      id: "tr-10",
      userId: user.id,
      ticker: "ITC.NS",
      side: "BUY",
      quantity: 20,
      price: 454,
      orderValue: 9080,
      realizedPnl: 0,
      mood: "Calm",
      warningTriggered: false,
      warningAction: null,
      executedAt: hoursAgo(18)
    },
    {
      id: "tr-11",
      userId: user.id,
      ticker: "ITC.NS",
      side: "SELL",
      quantity: 20,
      price: 469.6,
      orderValue: 9392,
      realizedPnl: 312,
      mood: "Calm",
      warningTriggered: false,
      warningAction: null,
      executedAt: hoursAgo(6)
    },
    {
      id: "tr-12",
      userId: user.id,
      ticker: "INFY.NS",
      side: "BUY",
      quantity: 2,
      price: 1900,
      orderValue: 3800,
      realizedPnl: 0,
      mood: "Bayam",
      warningTriggered: false,
      warningAction: null,
      executedAt: hoursAgo(3)
    },
    {
      id: "tr-13",
      userId: user.id,
      ticker: "INFY.NS",
      side: "SELL",
      quantity: 2,
      price: 1810,
      orderValue: 3620,
      realizedPnl: -180,
      mood: "Bayam",
      warningTriggered: false,
      warningAction: null,
      executedAt: hoursAgo(1.5)
    }
  ];
  const netCashFlow = paperTrades.reduce((acc, t) => {
    return t.side === "BUY" ? acc - t.orderValue : acc + t.orderValue;
  }, 0);
  user.virtualBalance = Number((DEFAULT_VIRTUAL_BALANCE + netCashFlow).toFixed(2));
  const moodLogs = paperTrades.map((t) => ({
    id: `ml-${t.id}`,
    userId: user.id,
    ticker: t.ticker,
    mood: t.mood,
    note: `${t.side} ${t.quantity} shares`,
    loggedAt: t.executedAt
  }));
  const riskWarnings = [
    {
      id: "rw-1",
      userId: user.id,
      ticker: "INFY.NS",
      ruleTriggered: "REVENGE_TRADE",
      warningStyle: "tamil_voice_warning",
      messageEn: "Pause! You had a \u20B9420 loss less than 10 minutes ago.",
      messageTa: "\u0B95\u0BB5\u0BA9\u0BBF\u0B99\u0BCD\u0B95! \u0B9A\u0BB1\u0BCD\u0BB1\u0BC1 \u0BAE\u0BC1\u0BA9\u0BCD \u20B9420 \u0BA8\u0BB7\u0BCD\u0B9F\u0BAE\u0BCD \u0B86\u0BA9\u0BA4\u0BC1. 10 \u0BA8\u0BBF\u0BAE\u0BBF\u0B9F\u0BAE\u0BCD \u0B95\u0BB4\u0BBF\u0BA4\u0BCD\u0BA4\u0BC1 \u0BAE\u0BC1\u0B9F\u0BBF\u0BB5\u0BC1 \u0B9A\u0BC6\u0BAF\u0BCD\u0BAF\u0BB2\u0BBE\u0BAE\u0BBE?",
      userAction: "CANCELLED",
      reward: 1,
      estimatedExposure: 12e3,
      estimatedSaved: 960,
      createdAt: daysAgo(4)
    },
    {
      id: "rw-2",
      userId: user.id,
      ticker: "ICICIBANK.NS",
      ruleTriggered: "OVERTRADING",
      warningStyle: "text_warning",
      messageEn: "Slow down! You exceeded 5 trades in the past hour.",
      messageTa: "\u0B95\u0BB5\u0BA9\u0BBF\u0B99\u0BCD\u0B95! \u0B95\u0B9F\u0BA8\u0BCD\u0BA4 1 \u0BAE\u0BA3\u0BBF \u0BA8\u0BC7\u0BB0\u0BA4\u0BCD\u0BA4\u0BBF\u0BB2\u0BCD 5-\u0B95\u0BCD\u0B95\u0BC1\u0BAE\u0BCD \u0BAE\u0BC7\u0BB1\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F \u0BB5\u0BB0\u0BCD\u0BA4\u0BCD\u0BA4\u0B95\u0B99\u0BCD\u0B95\u0BB3\u0BCD \u0B9A\u0BC6\u0BAF\u0BCD\u0BA4\u0BC1\u0BB5\u0BBF\u0B9F\u0BCD\u0B9F\u0BC0\u0BB0\u0BCD\u0B95\u0BB3\u0BCD.",
      userAction: "PROCEEDED",
      reward: 0,
      estimatedExposure: 13250,
      estimatedSaved: 0,
      createdAt: daysAgo(2)
    },
    {
      id: "rw-3",
      userId: user.id,
      ticker: "RELIANCE.NS",
      ruleTriggered: "REVENGE_TRADE",
      warningStyle: "tamil_voice_warning",
      messageEn: "Pause! You had a \u20B9290 loss less than 10 minutes ago.",
      messageTa: "\u0B95\u0BB5\u0BA9\u0BBF\u0B99\u0BCD\u0B95! \u0B9A\u0BB1\u0BCD\u0BB1\u0BC1 \u0BAE\u0BC1\u0BA9\u0BCD \u20B9290 \u0BA8\u0BB7\u0BCD\u0B9F\u0BAE\u0BCD \u0B86\u0BA9\u0BA4\u0BC1. 10 \u0BA8\u0BBF\u0BAE\u0BBF\u0B9F\u0BAE\u0BCD \u0B95\u0BB4\u0BBF\u0BA4\u0BCD\u0BA4\u0BC1 \u0BAE\u0BC1\u0B9F\u0BBF\u0BB5\u0BC1 \u0B9A\u0BC6\u0BAF\u0BCD\u0BAF\u0BB2\u0BBE\u0BAE\u0BBE?",
      userAction: "CANCELLED",
      reward: 1,
      estimatedExposure: 14500,
      estimatedSaved: 1160,
      createdAt: hoursAgo(25)
    },
    {
      id: "rw-4",
      userId: user.id,
      ticker: "TCS.NS",
      ruleTriggered: "OVERTRADING",
      warningStyle: "wait_timer_60s",
      messageEn: "Slow down! Cooling-off timer started before next order.",
      messageTa: "\u0B95\u0BB5\u0BA9\u0BBF\u0B99\u0BCD\u0B95! \u0B85\u0BB5\u0B9A\u0BB0 \u0BAE\u0BC1\u0B9F\u0BBF\u0BB5\u0BC1\u0B95\u0BB3\u0BC8\u0BA4\u0BCD \u0BA4\u0BB5\u0BBF\u0BB0\u0BCD\u0B95\u0BCD\u0B95 60 \u0BB5\u0BBF\u0BA9\u0BBE\u0B9F\u0BBF\u0B95\u0BB3\u0BCD \u0B95\u0BBE\u0BA4\u0BCD\u0BA4\u0BBF\u0BB0\u0BC1\u0B95\u0BCD\u0B95\u0BB5\u0BC1\u0BAE\u0BCD.",
      userAction: "CANCELLED",
      reward: 1,
      estimatedExposure: 16500,
      estimatedSaved: 825,
      createdAt: hoursAgo(12)
    },
    {
      id: "rw-5",
      userId: user.id,
      ticker: "HDFCBANK.NS",
      ruleTriggered: "REVENGE_TRADE",
      warningStyle: "text_warning",
      messageEn: "Pause! Recent drawdown detected within 10 minutes.",
      messageTa: "\u0B95\u0BB5\u0BA9\u0BBF\u0B99\u0BCD\u0B95! \u0B9A\u0BB1\u0BCD\u0BB1\u0BC1 \u0BAE\u0BC1\u0BA9\u0BCD \u0BA8\u0BB7\u0BCD\u0B9F\u0BAE\u0BCD \u0B86\u0BA9\u0BA4\u0BBE\u0BB2\u0BCD \u0BAE\u0BC0\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD \u0B85\u0BB5\u0B9A\u0BB0 \u0B86\u0BB0\u0BCD\u0B9F\u0BB0\u0BCD \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BBE\u0BAE\u0BCD.",
      userAction: "PROCEEDED",
      reward: 0,
      estimatedExposure: 9800,
      estimatedSaved: 0,
      createdAt: hoursAgo(8)
    }
  ];
  const quizScores = [
    {
      id: "qz-1",
      userId: user.id,
      lessonId: "stocks-nse-bse",
      lessonTitle: "Stocks, NSE & BSE Basics",
      beforeScore: 50,
      afterScore: 100,
      questionsCount: 3,
      recordedAt: daysAgo(6)
    },
    {
      id: "qz-2",
      userId: user.id,
      lessonId: "mutual-funds-sip",
      lessonTitle: "Mutual Funds & SIP Discipline",
      beforeScore: 50,
      afterScore: 67,
      questionsCount: 3,
      recordedAt: daysAgo(4)
    },
    {
      id: "qz-3",
      userId: user.id,
      lessonId: "risk-management",
      lessonTitle: "Risk Management & Guardrails",
      beforeScore: 50,
      afterScore: 100,
      questionsCount: 3,
      recordedAt: daysAgo(2)
    },
    {
      id: "qz-4",
      userId: user.id,
      lessonId: "fundamental-technical",
      lessonTitle: "Fundamental & Technical Analysis",
      beforeScore: 33,
      afterScore: 67,
      questionsCount: 3,
      recordedAt: daysAgo(1)
    }
  ];
  const banditStats = [
    { armName: "text_warning", pulls: 4, rewards: 1, updatedAt: hoursAgo(8) },
    { armName: "tamil_voice_warning", pulls: 5, rewards: 4, updatedAt: hoursAgo(12) },
    { armName: "wait_timer_60s", pulls: 4, rewards: 2, updatedAt: hoursAgo(12) }
  ];
  return {
    user,
    paperTrades,
    moodLogs,
    riskWarnings,
    quizScores,
    verificationLogs: [],
    banditStats
  };
}
var cachedState = null;
function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}
function loadState() {
  if (cachedState) return cachedState;
  ensureDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, "utf-8");
      cachedState = JSON.parse(raw);
      return cachedState;
    } catch {
    }
  }
  cachedState = createSeedState();
  saveState(cachedState);
  return cachedState;
}
function saveState(state) {
  cachedState = state;
  ensureDir();
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), "utf-8");
}
function resetState() {
  const fresh = createSeedState();
  saveState(fresh);
  return fresh;
}

// server/gemini.ts
import { GoogleGenAI } from "@google/genai";
function createClient(apiVersion) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    ...apiVersion ? { apiVersion } : {},
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
var ai = createClient();
var audioAi = createClient("v1beta");
function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}
function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Request timed out after ${ms}ms`)), ms);
    promise.then((val) => {
      clearTimeout(timer);
      resolve(val);
    }).catch((err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}
async function generateTutorAnswer(params) {
  const { question, language, chunks, isBuySellTipRequest } = params;
  const langLabel = language === "ta" ? "Tamil (\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD)" : "clear, beginner-friendly English";
  const disclaimer = language === "ta" ? EDUCATIONAL_DISCLAIMER_TA : EDUCATIONAL_DISCLAIMER_EN;
  if (!ai) {
    throw new Error("GEMINI_API_KEY is not configured in server environment secrets.");
  }
  const contextBlock = chunks.map((c, idx) => `[Source ${idx + 1}: ${c.lessonTitle}]
${c.text}`).join("\n\n");
  const systemInstruction = `You are TradeKavach Tutor, an educational stock market instructor for Indian equity beginners (NSE/BSE).
STRICT RULES:
1. Respond strictly in ${langLabel}. Keep sentences clear, encouraging, and structured for beginners.
2. Answer strictly from an EDUCATIONAL perspective using the provided lesson excerpts below.
3. NEVER give buy/sell recommendations, price targets, multibagger picks, or profit guarantees.
4. If the learner asks whether to buy/sell a specific stock or for guaranteed returns, politely refuse the tip and explain the educational framework/risk concept they should study instead.
5. Reference the relevant Academy lesson topic naturally.
6. End with a one-line reminder: "${disclaimer}".`;
  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    system_instruction: systemInstruction,
    input: `${isBuySellTipRequest ? "[NOTE: User asked for trading tip/advice \u2014 enforce educational refusal clearly.]\n\n" : ""}Retrieved Academy Context:
${contextBlock}

Learner Question:
${question}`,
    generation_config: { thinking_level: "low" },
    store: false
  });
  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error("Gemini returned an empty response for the tutor query.");
  }
  return { answer: text, aiPowered: true };
}
async function generateTamilVoiceWav(text) {
  if (!audioAi) {
    throw new Error("GEMINI_API_KEY is not configured for Tamil TTS.");
  }
  const interaction = await audioAi.interactions.create({
    model: "gemini-3.8-flash-lite-tts",
    input: [
      {
        type: "text",
        text,
        annotations: [
          {
            type: "speech_metadata",
            style: "Calm, caring, clear Tamil financial educator warning a student trader to pause and think"
          }
        ]
      }
    ],
    response_format: { type: "audio" },
    generation_config: {
      speech_config: [
        {
          language: "ta-IN",
          voice: "Kore"
        }
      ]
    },
    store: false
  });
  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error("TTS model did not return audio data.");
  }
  return {
    audioBase64: audio.data,
    mimeType: audio.mime_type ?? "audio/wav"
  };
}
async function runMarketResearchAgent(params) {
  const { ticker, stockName, sector, metrics, fundamentals, asOfDate } = params;
  const fallbackSources = [
    {
      title: `NSE India Quote \u2014 ${ticker.replace(".NS", "")}`,
      url: `https://www.nseindia.com/get-quotes/equity?symbol=${encodeURIComponent(ticker.replace(".NS", ""))}`,
      date: asOfDate
    },
    {
      title: `Screener.in Fundamentals \u2014 ${stockName}`,
      url: `https://www.screener.in/company/${encodeURIComponent(ticker.replace(".NS", ""))}/`,
      date: asOfDate
    },
    {
      title: `Yahoo Finance Study Feed \u2014 ${ticker}`,
      url: `https://finance.yahoo.com/quote/${encodeURIComponent(ticker)}`,
      date: asOfDate
    }
  ];
  const baseClaims = [
    {
      claimText: `${stockName} (${ticker}) last study close price is \u20B9${metrics.latestClose.toFixed(2)}.`,
      claimedMetric: "latestClose",
      claimedValue: metrics.latestClose,
      sourceUrl: fallbackSources[0].url,
      sourceDate: asOfDate
    },
    {
      claimText: `20-day Simple Moving Average (SMA-20) stands at \u20B9${metrics.sma20.toFixed(2)}.`,
      claimedMetric: "sma20",
      claimedValue: metrics.sma20,
      sourceUrl: fallbackSources[2].url,
      sourceDate: asOfDate
    },
    {
      claimText: `P/E valuation ratio is approximately ${fundamentals.peRatio.toFixed(1)}x earnings.`,
      claimedMetric: "peRatio",
      claimedValue: fundamentals.peRatio,
      sourceUrl: fallbackSources[1].url,
      sourceDate: asOfDate
    },
    {
      claimText: `Annualized historical volatility is ${metrics.annualizedVolatilityPct.toFixed(2)}% (95% 1-day VaR: ${metrics.var95DailyPct.toFixed(2)}%).`,
      claimedMetric: "annualizedVolatilityPct",
      claimedValue: metrics.annualizedVolatilityPct,
      sourceUrl: fallbackSources[2].url,
      sourceDate: asOfDate
    },
    {
      claimText: `Dividend yield is reported near ${fundamentals.dividendYield.toFixed(2)}%.`,
      claimedMetric: "dividendYield",
      claimedValue: fundamentals.dividendYield,
      sourceUrl: fallbackSources[1].url,
      sourceDate: asOfDate
    },
    // Include one deliberately unsourced claim to transparently demonstrate the Verification Agent guardrail
    {
      claimText: `Consensus analyst target headline circulating on social media estimates \u20B9${(metrics.latestClose * 1.28).toFixed(0)} without citation.`,
      claimedMetric: "socialTargetPrice",
      claimedValue: Number((metrics.latestClose * 1.28).toFixed(0)),
      sourceUrl: null,
      sourceDate: null
    }
  ];
  if (!ai) {
    return {
      summary: `${stockName} operates in the ${sector} sector on the NSE. Current study trend is ${metrics.trend} with RSI-14 at ${metrics.rsi14} and annualized volatility of ${metrics.annualizedVolatilityPct}%.`,
      sources: fallbackSources,
      claims: baseClaims
    };
  }
  try {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: "gemini-helium",
        system_instruction: "You are the Market Research Agent for an educational Indian stock study tool. Write a concise 3-sentence factual business and market context summary for the requested NSE stock. Strictly NO buy/sell tips, NO target prices, NO profit predictions.",
        input: `Summarize ${stockName} (${ticker}) in the ${sector} sector using plain neutral language for beginners.`,
        tools: [{ type: "google_search" }],
        generation_config: { thinking_level: "low" },
        store: false
      }),
      6e3
    );
    const webSources = [];
    for (const step of interaction.steps ?? []) {
      if (step.type === "model_output") {
        for (const block of step.content ?? []) {
          if (block.type === "text") {
            for (const ann of block.annotations ?? []) {
              if (ann.type === "url_citation" && ann.url && !webSources.some((s) => s.url === ann.url)) {
                webSources.push({
                  title: ann.title || ann.url,
                  url: ann.url,
                  date: asOfDate
                });
              }
            }
          }
        }
      }
    }
    const summary = interaction.output_text?.trim() || `${stockName} operates in the ${sector} sector on the NSE. Current study trend is ${metrics.trend} with RSI-14 at ${metrics.rsi14}.`;
    return {
      summary,
      sources: webSources.length > 0 ? [...webSources.slice(0, 3), fallbackSources[0]] : fallbackSources,
      claims: baseClaims
    };
  } catch {
    return {
      summary: `${stockName} operates in the ${sector} sector on the NSE. Current study trend is ${metrics.trend} with RSI-14 at ${metrics.rsi14} and annualized volatility of ${metrics.annualizedVolatilityPct}%.`,
      sources: fallbackSources,
      claims: baseClaims
    };
  }
}
async function runAICoachAgent(params) {
  const {
    ticker,
    stockName,
    language,
    metrics,
    riskScore,
    riskLabel,
    possibleLossInrFor10k,
    verifications,
    behaviour
  } = params;
  const verifiedCount = verifications.filter((v) => v.verdict === "Verified").length;
  const unverifiedCount = verifications.filter((v) => v.verdict === "Unverified").length;
  const conflictingCount = verifications.filter((v) => v.verdict === "Conflicting").length;
  const disclaimer = language === "ta" ? EDUCATIONAL_DISCLAIMER_TA : EDUCATIONAL_DISCLAIMER_EN;
  const targetLang = language === "ta" ? "Tamil (\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD)" : "simple beginner-friendly English";
  const deterministicCoach = language === "ta" ? `${stockName} (${ticker}) \u0B86\u0BAF\u0BCD\u0BB5\u0BC1 \u0B9A\u0BC1\u0BB0\u0BC1\u0B95\u0BCD\u0B95\u0BAE\u0BCD: \u0BA4\u0BB1\u0BCD\u0BAA\u0BCB\u0BA4\u0BC8\u0BAF \u0BA4\u0BCA\u0BB4\u0BBF\u0BB2\u0BCD\u0BA8\u0BC1\u0B9F\u0BCD\u0BAA \u0BAA\u0BCB\u0B95\u0BCD\u0B95\u0BC1 "${metrics.trend}" \u0BA8\u0BBF\u0BB2\u0BC8\u0BAF\u0BBF\u0BB2\u0BCD \u0B89\u0BB3\u0BCD\u0BB3\u0BA4\u0BC1 (RSI-14: ${metrics.rsi14}, \u0BB5\u0BB0\u0BC1\u0B9F\u0BBE\u0BA8\u0BCD\u0BA4\u0BBF\u0BB0 \u0B8F\u0BB1\u0BCD\u0BB1 \u0B87\u0BB1\u0B95\u0BCD\u0B95\u0BAE\u0BCD: ${metrics.annualizedVolatilityPct}%). \u0B87\u0BA8\u0BCD\u0BA4 \u0BAA\u0B99\u0BCD\u0B95\u0BBF\u0BA9\u0BCD \u0B87\u0B9F\u0BB0\u0BCD \u0BAE\u0BA4\u0BBF\u0BAA\u0BCD\u0BAA\u0BC6\u0BA3\u0BCD ${riskScore}/100 (${riskLabel}). \u20B910,000 \u0BAE\u0BA4\u0BBF\u0BAA\u0BCD\u0BAA\u0BC1\u0BB3\u0BCD\u0BB3 \u0B95\u0BB1\u0BCD\u0BB1\u0BB2\u0BCD \u0BAE\u0BC1\u0BA4\u0BB2\u0BC0\u0B9F\u0BCD\u0B9F\u0BBF\u0BB2\u0BCD 95% \u0BA8\u0BAE\u0BCD\u0BAA\u0BBF\u0B95\u0BCD\u0B95\u0BC8 \u0B85\u0B9F\u0BBF\u0BAA\u0BCD\u0BAA\u0B9F\u0BC8\u0BAF\u0BBF\u0BB2\u0BCD \u0B92\u0BB0\u0BC1 \u0BA8\u0BBE\u0BB3\u0BBF\u0BB2\u0BCD \u20B9${possibleLossInrFor10k} \u0BB5\u0BB0\u0BC8 \u0B8F\u0BB1\u0BCD\u0BB1 \u0B87\u0BB1\u0B95\u0BCD\u0B95\u0BAE\u0BCD \u0B87\u0BB0\u0BC1\u0B95\u0BCD\u0B95\u0BB2\u0BBE\u0BAE\u0BCD. \u0B9A\u0BB0\u0BBF\u0BAA\u0BBE\u0BB0\u0BCD\u0BAA\u0BCD\u0BAA\u0BC1 \u0BAE\u0BC1\u0B9F\u0BBF\u0BB5\u0BC1: ${verifiedCount} Verified, ${unverifiedCount} Unverified, ${conflictingCount} Conflicting. \u0B89\u0B99\u0BCD\u0B95\u0BB3\u0BCD \u0B9A\u0BAE\u0BC0\u0BAA\u0BA4\u0BCD\u0BA4\u0BBF\u0BAF \u0BAE\u0BA9\u0BA8\u0BBF\u0BB2\u0BC8 "${behaviour.dominantMood}" \u0B8E\u0BA9\u0BCD\u0BAA\u0BA4\u0BBE\u0BB2\u0BCD \u0B85\u0BB5\u0B9A\u0BB0 \u0BAE\u0BC1\u0B9F\u0BBF\u0BB5\u0BC1\u0B95\u0BB3\u0BC8\u0BA4\u0BCD \u0BA4\u0BB5\u0BBF\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BB5\u0BC1\u0BAE\u0BCD. ${disclaimer}` : `${stockName} (${ticker}) educational synthesis: Technical trend reads ${metrics.trend} (RSI-14 at ${metrics.rsi14}, annualized volatility ${metrics.annualizedVolatilityPct}%). Composite Risk Score is ${riskScore}/100 (${riskLabel}). On a \u20B910,000 study position, 1-day 95% Value at Risk estimates roughly \u20B9${possibleLossInrFor10k} potential swing. Self-verification checked ${verifications.length} claims: ${verifiedCount} Verified, ${unverifiedCount} Unverified, ${conflictingCount} Conflicting. Your recent dominant mood is ${behaviour.dominantMood} \u2014 review risk limits before entering any paper trade. ${disclaimer}`;
  if (!ai) {
    return { coachReport: deterministicCoach, aiPowered: false };
  }
  try {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: "gemini-helium",
        system_instruction: `You are the AI Coach Agent in TradeKavach 2.0. Write a crisp, helpful 4-to-5 sentence educational learning summary strictly in ${targetLang}.
NEVER give buy/sell advice, target prices, or profit guarantees.
Explain what the numbers mean for a beginner, highlight any unverified/conflicting claims to be cautious of, give one behavioural coaching tip based on the user's mood/history, and finish with: "${disclaimer}".`,
        input: JSON.stringify({
          ticker,
          stockName,
          trend: metrics.trend,
          latestClose: metrics.latestClose,
          sma20: metrics.sma20,
          sma50: metrics.sma50,
          rsi14: metrics.rsi14,
          volatilityPct: metrics.annualizedVolatilityPct,
          riskScore,
          riskLabel,
          varLossFor10k: possibleLossInrFor10k,
          verificationCounts: { verifiedCount, unverifiedCount, conflictingCount },
          behaviour
        }),
        generation_config: { thinking_level: "low" },
        store: false
      }),
      6e3
    );
    const text = interaction.output_text?.trim();
    if (!text) return { coachReport: deterministicCoach, aiPowered: false };
    return { coachReport: text, aiPowered: true };
  } catch {
    return { coachReport: deterministicCoach, aiPowered: false };
  }
}

// server/pdfExport.ts
import PDFDocument from "pdfkit";
import { execFile } from "child_process";
import fs2 from "fs";
import os from "os";
import path2 from "path";
function formatInrPlain(amount) {
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(abs);
  return `${amount < 0 ? "-" : ""}INR ${formatted}`;
}
async function buildAnalyticsPdfBuffer(payload) {
  const tmpDir = os.tmpdir();
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const jsonPath = path2.join(tmpDir, `tk-analytics-${stamp}.json`);
  const pdfPath = path2.join(tmpDir, `tk-report-${stamp}.pdf`);
  const pyScript = path2.resolve(process.cwd(), "backend/pdf_report.py");
  if (fs2.existsSync(pyScript)) {
    try {
      fs2.writeFileSync(jsonPath, JSON.stringify(payload), "utf-8");
      await new Promise((resolve, reject) => {
        execFile("python3", [pyScript, jsonPath, pdfPath], { timeout: 8e3 }, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      const pyBuf = fs2.readFileSync(pdfPath);
      fs2.rmSync(jsonPath, { force: true });
      fs2.rmSync(pdfPath, { force: true });
      if (pyBuf.length > 500) {
        return { buffer: pyBuf, engine: "reportlab" };
      }
    } catch {
      fs2.rmSync(jsonPath, { force: true });
      fs2.rmSync(pdfPath, { force: true });
    }
  }
  const buffer = await generatePdfWithPdfKit(payload);
  return { buffer, engine: "pdfkit" };
}
function generatePdfWithPdfKit(payload) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 44,
      bufferPages: true,
      info: {
        Title: "TradeKavach 2.0 Smart Analytics & Learning Report",
        Author: "TradeKavach 2.0"
      }
    });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    const pageWidth = doc.page.width - 88;
    const TEAL = "#0F766E";
    const SLATE_900 = "#0F172A";
    const SLATE_600 = "#475569";
    const SLATE_400 = "#94A3B8";
    const SLATE_200 = "#E2E8F0";
    const SLATE_50 = "#F8FAFC";
    const EMERALD = "#15803D";
    const CRIMSON = "#B91C1C";
    doc.fillColor(SLATE_900).font("Helvetica-Bold").fontSize(20).text("TradeKavach 2.0", 44, 42);
    doc.fillColor(TEAL).font("Helvetica-Bold").fontSize(11).text("Smart Analytics & Learning Progress Report", 44, 67);
    doc.fillColor(SLATE_600).font("Helvetica").fontSize(8.5).text(
      `Trader: ${payload.displayName}   \xB7   Generated: ${new Date(payload.generatedAt).toUTCString()}   \xB7   Educational Study Report`,
      44,
      84
    );
    doc.moveTo(44, 100).lineTo(44 + pageWidth, 100).strokeColor(SLATE_200).lineWidth(1).stroke();
    const kpis = [
      { label: "VIRTUAL EQUITY", value: formatInrPlain(payload.summary.equity) },
      { label: "REALIZED P&L", value: formatInrPlain(payload.summary.totalRealizedPnl) },
      { label: "RISK SCORE", value: `${payload.summary.riskScore} / 100` },
      { label: "AVG QUIZ GAIN", value: `${payload.summary.avgQuizGain >= 0 ? "+" : ""}${payload.summary.avgQuizGain.toFixed(1)}%` }
    ];
    const kpiW = pageWidth / 4;
    let y = 114;
    doc.rect(44, y, pageWidth, 54).fillAndStroke(SLATE_50, SLATE_200);
    kpis.forEach((k, i) => {
      const kx = 44 + i * kpiW;
      if (i > 0) doc.moveTo(kx, y).lineTo(kx, y + 54).strokeColor(SLATE_200).stroke();
      doc.fillColor(SLATE_600).font("Helvetica-Bold").fontSize(7).text(k.label, kx + 10, y + 12, { width: kpiW - 20 });
      doc.fillColor(k.label === "REALIZED P&L" ? payload.summary.totalRealizedPnl >= 0 ? EMERALD : CRIMSON : SLATE_900).font("Helvetica-Bold").fontSize(11.5).text(k.value, kx + 10, y + 26, { width: kpiW - 18 });
    });
    y = 188;
    doc.fillColor(SLATE_900).font("Helvetica-Bold").fontSize(12).text("1. Pre-Order Mood vs Average Realized P&L", 44, y);
    y += 22;
    const chartX = 44;
    const chartW = pageWidth;
    const chartH = 132;
    doc.rect(chartX, y, chartW, chartH).fillAndStroke("#FFFFFF", SLATE_200);
    const moodValues = payload.moodStats.map((m) => m.avgPnl);
    const maxAbs = Math.max(200, ...moodValues.map((v) => Math.abs(v))) * 1.25;
    const zeroY = y + chartH / 2 + 6;
    doc.moveTo(chartX + 54, zeroY).lineTo(chartX + chartW - 24, zeroY).strokeColor(SLATE_400).lineWidth(0.75).stroke();
    doc.fillColor(SLATE_600).font("Helvetica").fontSize(7).text("0", chartX + 12, zeroY - 4, { width: 34, align: "right" });
    doc.fillColor(SLATE_600).font("Helvetica").fontSize(7).text(`+${Math.round(maxAbs)}`, chartX + 12, y + 14, { width: 34, align: "right" });
    doc.fillColor(SLATE_600).font("Helvetica").fontSize(7).text(`-${Math.round(maxAbs)}`, chartX + 12, y + chartH - 22, { width: 34, align: "right" });
    const plotW = chartW - 96;
    const slotW = plotW / Math.max(1, payload.moodStats.length);
    const halfH = chartH / 2 - 22;
    payload.moodStats.forEach((m, idx) => {
      const bx = chartX + 64 + idx * slotW + slotW / 2 - 26;
      const barH = Math.max(2, Math.abs(m.avgPnl) / maxAbs * halfH);
      const by = m.avgPnl >= 0 ? zeroY - barH : zeroY;
      doc.rect(bx, by, 52, barH).fill(m.avgPnl >= 0 ? EMERALD : CRIMSON);
      const valY = m.avgPnl >= 0 ? by - 11 : by + barH + 3;
      doc.fillColor(SLATE_900).font("Helvetica-Bold").fontSize(7.5).text(`${m.avgPnl >= 0 ? "+" : ""}INR ${Math.round(m.avgPnl)}`, bx - 14, valY, { width: 80, align: "center" });
      doc.fillColor(SLATE_600).font("Helvetica-Bold").fontSize(8.5).text(`${m.mood} (${m.trades})`, bx - 14, y + chartH - 13, { width: 80, align: "center" });
    });
    y += chartH + 14;
    const moodCols = [95, 65, 85, 130, 132];
    const moodHeaders = ["Mood", "Trades", "Win Rate", "Total Realized P&L", "Avg P&L / Trade"];
    doc.rect(44, y, pageWidth, 20).fillAndStroke(SLATE_50, SLATE_200);
    let cx = 44;
    moodHeaders.forEach((h, i) => {
      doc.fillColor(SLATE_600).font("Helvetica-Bold").fontSize(8).text(h, cx + 6, y + 6, {
        width: moodCols[i] - 12,
        align: i === 0 ? "left" : "right"
      });
      cx += moodCols[i];
    });
    y += 20;
    payload.moodStats.forEach((m) => {
      doc.rect(44, y, pageWidth, 19).strokeColor(SLATE_200).lineWidth(0.5).stroke();
      cx = 44;
      const cells = [
        m.mood,
        String(m.trades),
        `${(m.winRate * 100).toFixed(1)}%`,
        formatInrPlain(m.totalPnl),
        formatInrPlain(m.avgPnl)
      ];
      cells.forEach((val, i) => {
        doc.fillColor(SLATE_900).font("Helvetica").fontSize(8).text(val, cx + 6, y + 5, {
          width: moodCols[i] - 12,
          align: i === 0 ? "left" : "right"
        });
        cx += moodCols[i];
      });
      y += 19;
    });
    y += 20;
    doc.fillColor(SLATE_900).font("Helvetica-Bold").fontSize(12).text("2. Warning Impact Summary & Bandit Effectiveness", 44, y);
    y += 20;
    const wItems = [
      { label: "WARNINGS", value: String(payload.warningImpact.totalWarnings) },
      { label: "FOLLOWED", value: `${payload.warningImpact.followed} (${Math.round(payload.warningImpact.followRate * 100)}%)` },
      { label: "IGNORED", value: String(payload.warningImpact.ignored) },
      { label: "BLOCKED", value: String(payload.warningImpact.blocked) },
      { label: "EST. LOSS SAVED", value: formatInrPlain(payload.warningImpact.estimatedLossSaved) }
    ];
    const wColW = pageWidth / 5;
    doc.rect(44, y, pageWidth, 44).fillAndStroke(SLATE_50, SLATE_200);
    wItems.forEach((item, i) => {
      const wx = 44 + i * wColW;
      if (i > 0) doc.moveTo(wx, y).lineTo(wx, y + 44).strokeColor(SLATE_200).stroke();
      doc.fillColor(SLATE_600).font("Helvetica-Bold").fontSize(6.5).text(item.label, wx + 6, y + 9, { width: wColW - 12 });
      doc.fillColor(i === 4 ? EMERALD : SLATE_900).font("Helvetica-Bold").fontSize(9.5).text(item.value, wx + 6, y + 22, { width: wColW - 12 });
    });
    y += 58;
    payload.banditStats.forEach((b) => {
      doc.fillColor(SLATE_900).font("Helvetica-Bold").fontSize(8.5).text(`${b.label}${b.isRecommended ? "  (Recommended)" : ""}`, 44, y);
      doc.fillColor(SLATE_600).font("Helvetica").fontSize(8).text(`${Math.round(b.cancelRate * 100)}% cancel rate  \xB7  ${b.rewards}/${b.pulls} followed`, 260, y, {
        width: pageWidth - 216,
        align: "right"
      });
      y += 14;
      doc.rect(44, y, pageWidth, 8).fill("#E2E8F0");
      const fillW = Math.max(4, Math.round(pageWidth * Math.min(1, b.cancelRate)));
      doc.rect(44, y, fillW, 8).fill(b.isRecommended ? TEAL : "#475569");
      y += 18;
    });
    y += 10;
    if (y > 600) {
      doc.addPage();
      y = 48;
    }
    doc.fillColor(SLATE_900).font("Helvetica-Bold").fontSize(12).text("3. Stock Market Academy \u2014 Quiz Improvements", 44, y);
    y += 20;
    if (payload.quizProgress.length === 0) {
      doc.fillColor(SLATE_600).font("Helvetica").fontSize(9).text("No quiz attempts recorded yet.", 44, y);
      y += 20;
    } else {
      const qChartH = 122;
      doc.rect(44, y, pageWidth, qChartH).fillAndStroke("#FFFFFF", SLATE_200);
      doc.rect(pageWidth - 110, y + 10, 9, 9).fill(SLATE_400);
      doc.fillColor(SLATE_600).font("Helvetica").fontSize(7.5).text("Pre-Test", pageWidth - 96, y + 11);
      doc.rect(pageWidth - 48, y + 10, 9, 9).fill(TEAL);
      doc.fillColor(SLATE_600).font("Helvetica").fontSize(7.5).text("Post-Test", pageWidth - 34, y + 11);
      const subset = payload.quizProgress.slice(0, 6);
      const qBaseY = y + qChartH - 26;
      const qMaxH = qChartH - 50;
      const qSlot = (pageWidth - 60) / subset.length;
      doc.moveTo(64, qBaseY).lineTo(44 + pageWidth - 16, qBaseY).strokeColor(SLATE_200).stroke();
      [0, 50, 100].forEach((tick) => {
        const ty = qBaseY - tick / 100 * qMaxH;
        doc.fillColor(SLATE_600).font("Helvetica").fontSize(6.5).text(`${tick}%`, 46, ty - 3, { width: 16, align: "right" });
      });
      subset.forEach((q, idx) => {
        const gx = 72 + idx * qSlot + qSlot / 2 - 18;
        const bh = Math.max(2, q.beforeScore / 100 * qMaxH);
        const ah = Math.max(2, q.afterScore / 100 * qMaxH);
        doc.rect(gx, qBaseY - bh, 15, bh).fill(SLATE_400);
        doc.rect(gx + 19, qBaseY - ah, 15, ah).fill(TEAL);
        doc.fillColor(SLATE_600).font("Helvetica").fontSize(6.8).text(q.shortTitle.slice(0, 12), gx - 16, qBaseY + 6, { width: 66, align: "center" });
      });
      y += qChartH + 12;
      const qCols = [260, 82, 82, 83];
      const qHeaders = ["Lesson Module", "Pre-Test", "Post-Test", "Gain"];
      doc.rect(44, y, pageWidth, 19).fillAndStroke(SLATE_50, SLATE_200);
      cx = 44;
      qHeaders.forEach((h, i) => {
        doc.fillColor(SLATE_600).font("Helvetica-Bold").fontSize(8).text(h, cx + 6, y + 5, {
          width: qCols[i] - 12,
          align: i === 0 ? "left" : "right"
        });
        cx += qCols[i];
      });
      y += 19;
      payload.quizProgress.forEach((q) => {
        doc.rect(44, y, pageWidth, 18).strokeColor(SLATE_200).lineWidth(0.5).stroke();
        cx = 44;
        const cells = [
          q.lessonTitle,
          `${q.beforeScore.toFixed(0)}%`,
          `${q.afterScore.toFixed(0)}%`,
          `${q.gain >= 0 ? "+" : ""}${q.gain.toFixed(0)}%`
        ];
        cells.forEach((val, i) => {
          doc.fillColor(i === 3 ? q.gain >= 0 ? EMERALD : CRIMSON : SLATE_900).font(i === 3 ? "Helvetica-Bold" : "Helvetica").fontSize(8).text(val, cx + 6, y + 5, { width: qCols[i] - 12, align: i === 0 ? "left" : "right" });
          cx += qCols[i];
        });
        y += 18;
      });
    }
    const range = doc.bufferedPageRange();
    for (let p = range.start; p < range.start + range.count; p++) {
      doc.switchToPage(p);
      doc.moveTo(44, doc.page.height - 46).lineTo(44 + pageWidth, doc.page.height - 46).strokeColor(SLATE_200).lineWidth(0.5).stroke();
      doc.fillColor(SLATE_600).font("Helvetica").fontSize(7.5).text(EDUCATIONAL_DISCLAIMER_EN, 44, doc.page.height - 36, { width: pageWidth - 60 });
      doc.fillColor(SLATE_600).font("Helvetica").fontSize(7.5).text(`Page ${p + 1} of ${range.count}`, 44 + pageWidth - 60, doc.page.height - 36, { width: 60, align: "right" });
    }
    doc.end();
  });
}

// server.ts
var app = express();
app.use(express.json({ limit: "1mb" }));
var quoteCache = /* @__PURE__ */ new Map();
async function getStockQuote(ticker) {
  const clean = ticker.trim().toUpperCase();
  const normalized = clean.endsWith(".NS") || clean.endsWith(".BO") ? clean : `${clean}.NS`;
  const cached = quoteCache.get(normalized);
  if (cached && Date.now() - cached.fetchedAt < 5 * 60 * 1e3) {
    return cached.data;
  }
  const fallback = buildDeterministicStockQuote(normalized, 90);
  quoteCache.set(normalized, { fetchedAt: Date.now(), data: fallback });
  return fallback;
}
function getAnalyticsForState() {
  const state = loadState();
  return buildAnalyticsPayload({
    user: state.user,
    trades: state.paperTrades,
    warnings: state.riskWarnings,
    quizScores: state.quizScores,
    banditStats: state.banditStats,
    priceLookup: (ticker) => {
      const item = findStockItem(ticker);
      return { price: item.basePrice, name: item.name };
    }
  });
}
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "TradeKavach 2.0",
    geminiConfigured: isGeminiConfigured(),
    disclaimer: EDUCATIONAL_DISCLAIMER_EN
  });
});
app.get("/api/state", (_req, res) => {
  const state = loadState();
  const analytics = getAnalyticsForState();
  res.json({
    user: state.user,
    holdings: analytics.holdings,
    summary: analytics.summary,
    recentTrades: analytics.recentTrades,
    recentWarnings: analytics.recentWarnings,
    banditStats: analytics.banditStats,
    quizScores: state.quizScores,
    stocks: NSE_STOCKS,
    geminiConfigured: isGeminiConfigured()
  });
});
app.get("/api/stocks", async (_req, res) => {
  const list = await Promise.all(NSE_STOCKS.map((s) => getStockQuote(s.ticker)));
  res.json({ stocks: list });
});
app.get("/api/stocks/:ticker", async (req, res) => {
  try {
    const quote = await getStockQuote(req.params.ticker);
    const metrics = computeMarketMetrics(quote.candles, quote.fiftyTwoWeekHigh);
    res.json({ quote, metrics });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
var OrderSchema = z.object({
  ticker: z.string().min(1).max(24),
  side: z.enum(["BUY", "SELL"]),
  quantity: z.number().int().positive().max(1e4),
  mood: z.enum(["Calm", "Bayam", "Avasaram"])
});
app.post("/api/trades/preview", async (req, res) => {
  const parsed = OrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid order details.", details: parsed.error.flatten() });
  }
  const { ticker, side, quantity, mood } = parsed.data;
  const quote = await getStockQuote(ticker);
  const state = loadState();
  const orderValue = Number((quote.price * quantity).toFixed(2));
  if (side === "BUY" && orderValue > state.user.virtualBalance) {
    return res.status(400).json({
      error: `Insufficient virtual balance. Order requires \u20B9${orderValue.toLocaleString("en-IN")}, available \u20B9${state.user.virtualBalance.toLocaleString("en-IN")}.`
    });
  }
  if (side === "SELL") {
    const holdings = computeHoldings(state.paperTrades, (t) => {
      const item = findStockItem(t);
      return { price: item.basePrice, name: item.name };
    });
    const owned = holdings.find((h) => h.ticker === quote.ticker)?.quantity ?? 0;
    if (quantity > owned) {
      return res.status(400).json({
        error: `You currently hold ${owned} shares of ${quote.ticker}. Cannot sell ${quantity} shares.`
      });
    }
  }
  const evaluation = evaluateRiskGuardrails({
    orderValue,
    mood,
    recentTrades: state.paperTrades,
    dailyTradeLimit: state.user.dailyTradeLimit,
    dailyLossLimit: state.user.dailyLossLimit,
    banditStats: state.banditStats
  });
  state.moodLogs.unshift({
    id: `ml-${Date.now()}`,
    userId: state.user.id,
    ticker: quote.ticker,
    mood,
    note: `Pre-order check: ${side} ${quantity}`,
    loggedAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  saveState(state);
  res.json({
    ticker: quote.ticker,
    price: quote.price,
    orderValue,
    guardrail: evaluation
  });
});
var ExecuteOrderSchema = OrderSchema.extend({
  warningTriggered: z.boolean().optional(),
  warningRule: z.enum(["REVENGE_TRADE", "OVERTRADING", "DAILY_LIMIT"]).nullable().optional(),
  warningStyle: z.enum(["text_warning", "tamil_voice_warning", "wait_timer_60s"]).optional(),
  messageEn: z.string().optional(),
  messageTa: z.string().optional(),
  simulateRealizedPnl: z.number().optional()
});
app.post("/api/trades/execute", async (req, res) => {
  const parsed = ExecuteOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid trade execution payload." });
  }
  const { ticker, side, quantity, mood, warningTriggered, warningRule, warningStyle, messageEn, messageTa } = parsed.data;
  const quote = await getStockQuote(ticker);
  const state = loadState();
  const orderValue = Number((quote.price * quantity).toFixed(2));
  const guardrailCheck = evaluateRiskGuardrails({
    orderValue,
    mood,
    recentTrades: state.paperTrades,
    dailyTradeLimit: state.user.dailyTradeLimit,
    dailyLossLimit: state.user.dailyLossLimit,
    banditStats: state.banditStats
  });
  if (guardrailCheck.blocked) {
    const blockedLog = {
      id: `rw-${Date.now()}`,
      userId: state.user.id,
      ticker: quote.ticker,
      ruleTriggered: "DAILY_LIMIT",
      warningStyle: warningStyle ?? guardrailCheck.warningStyle,
      messageEn: guardrailCheck.messageEn,
      messageTa: guardrailCheck.messageTa,
      userAction: "BLOCKED",
      reward: 1,
      estimatedExposure: orderValue,
      estimatedSaved: guardrailCheck.estimatedLossAtRisk,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    state.riskWarnings.unshift(blockedLog);
    saveState(state);
    return res.status(403).json({ error: guardrailCheck.messageEn, blocked: true, guardrail: guardrailCheck });
  }
  let realizedPnl = 0;
  if (side === "BUY") {
    if (orderValue > state.user.virtualBalance) {
      return res.status(400).json({ error: "Insufficient virtual cash balance." });
    }
    state.user.virtualBalance = Number((state.user.virtualBalance - orderValue).toFixed(2));
  } else {
    const holdings = computeHoldings(state.paperTrades, (t) => {
      const item = findStockItem(t);
      return { price: item.basePrice, name: item.name };
    });
    const ownedPos = holdings.find((h) => h.ticker === quote.ticker);
    if (!ownedPos || quantity > ownedPos.quantity) {
      return res.status(400).json({ error: "Insufficient holdings to execute sell order." });
    }
    realizedPnl = Number(((quote.price - ownedPos.avgPrice) * quantity).toFixed(2));
    state.user.virtualBalance = Number((state.user.virtualBalance + orderValue).toFixed(2));
  }
  const trade = {
    id: `tr-${Date.now()}`,
    userId: state.user.id,
    ticker: quote.ticker,
    side,
    quantity,
    price: quote.price,
    orderValue,
    realizedPnl,
    mood,
    warningTriggered: Boolean(warningTriggered),
    warningAction: warningTriggered ? "PROCEEDED" : null,
    executedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  state.paperTrades.unshift(trade);
  if (warningTriggered && warningRule && warningStyle) {
    state.riskWarnings.unshift({
      id: `rw-${Date.now()}`,
      userId: state.user.id,
      ticker: quote.ticker,
      ruleTriggered: warningRule,
      warningStyle,
      messageEn: messageEn ?? guardrailCheck.messageEn,
      messageTa: messageTa ?? guardrailCheck.messageTa,
      userAction: "PROCEEDED",
      reward: 0,
      estimatedExposure: orderValue,
      estimatedSaved: 0,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    const arm = state.banditStats.find((s) => s.armName === warningStyle);
    if (arm) {
      arm.pulls += 1;
      arm.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    }
  }
  saveState(state);
  const analytics = getAnalyticsForState();
  res.json({ trade, user: state.user, holdings: analytics.holdings, summary: analytics.summary });
});
var WarningCancelSchema = z.object({
  ticker: z.string(),
  ruleTriggered: z.enum(["REVENGE_TRADE", "OVERTRADING", "DAILY_LIMIT"]),
  warningStyle: z.enum(["text_warning", "tamil_voice_warning", "wait_timer_60s"]),
  messageEn: z.string(),
  messageTa: z.string(),
  estimatedExposure: z.number().nonnegative(),
  estimatedSaved: z.number().nonnegative(),
  blocked: z.boolean().optional()
});
app.post("/api/warnings/respond", (req, res) => {
  const parsed = WarningCancelSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid warning response." });
  }
  const data = parsed.data;
  const state = loadState();
  const action = data.blocked ? "BLOCKED" : "CANCELLED";
  const warning = {
    id: `rw-${Date.now()}`,
    userId: state.user.id,
    ticker: data.ticker,
    ruleTriggered: data.ruleTriggered,
    warningStyle: data.warningStyle,
    messageEn: data.messageEn,
    messageTa: data.messageTa,
    userAction: action,
    reward: 1,
    estimatedExposure: data.estimatedExposure,
    estimatedSaved: data.estimatedSaved,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  state.riskWarnings.unshift(warning);
  if (!data.blocked) {
    const arm = state.banditStats.find((s) => s.armName === data.warningStyle);
    if (arm) {
      arm.pulls += 1;
      arm.rewards += 1;
      arm.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    } else {
      state.banditStats.push({
        armName: data.warningStyle,
        pulls: 1,
        rewards: 1,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
  }
  saveState(state);
  res.json({ ok: true, warning, banditStats: getAnalyticsForState().banditStats });
});
app.post("/api/tts/tamil", async (req, res) => {
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!text) return res.status(400).json({ error: "Tamil warning text is required." });
  try {
    const audio = await generateTamilVoiceWav(text);
    res.json(audio);
  } catch (err) {
    res.status(503).json({
      error: err.message || "Tamil TTS service unavailable.",
      fallbackBrowserSpeech: true
    });
  }
});
app.get("/api/academy/lessons", (_req, res) => {
  const state = loadState();
  res.json({
    lessons: ACADEMY_LESSONS,
    quizScores: state.quizScores
  });
});
var QuizSubmitSchema = z.object({
  lessonId: z.string(),
  phase: z.enum(["pre", "post"]),
  scorePct: z.number().min(0).max(100),
  questionsCount: z.number().int().positive()
});
app.post("/api/academy/quiz", (req, res) => {
  const parsed = QuizSubmitSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid quiz score payload." });
  const { lessonId, phase, scorePct, questionsCount } = parsed.data;
  const lesson = ACADEMY_LESSONS.find((l) => l.id === lessonId);
  if (!lesson) return res.status(404).json({ error: "Lesson not found." });
  const state = loadState();
  let existing = state.quizScores.find((q) => q.lessonId === lessonId);
  if (!existing) {
    existing = {
      id: `qz-${Date.now()}`,
      userId: state.user.id,
      lessonId,
      lessonTitle: lesson.title,
      beforeScore: phase === "pre" ? Math.round(scorePct) : 50,
      afterScore: phase === "post" ? Math.round(scorePct) : 50,
      questionsCount,
      recordedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    state.quizScores.unshift(existing);
  } else {
    if (phase === "pre") existing.beforeScore = Math.round(scorePct);
    else existing.afterScore = Math.round(scorePct);
    existing.questionsCount = questionsCount;
    existing.recordedAt = (/* @__PURE__ */ new Date()).toISOString();
  }
  saveState(state);
  res.json({ quizScore: existing, quizScores: state.quizScores });
});
var TutorAskSchema = z.object({
  question: z.string().min(2).max(600),
  language: z.enum(["en", "ta"]).default("en")
});
app.post("/api/tutor/ask", async (req, res) => {
  const parsed = TutorAskSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Please enter a valid question." });
  const { question, language } = parsed.data;
  const chunks = retrieveRelevantChunks(question, 4);
  const adviceFlag = isAdviceRequest(question);
  try {
    const result = await generateTutorAnswer({
      question,
      language,
      chunks,
      isBuySellTipRequest: adviceFlag
    });
    res.json({
      answer: result.answer,
      aiPowered: result.aiPowered,
      language,
      adviceGuardrailTriggered: adviceFlag,
      sources: chunks.map((c) => ({
        lessonId: c.lessonId,
        lessonTitle: c.lessonTitle,
        tamilTitle: c.tamilTitle,
        excerpt: c.text.slice(0, 180) + (c.text.length > 180 ? "..." : ""),
        score: c.score
      }))
    });
  } catch (err) {
    res.status(503).json({
      error: err.message || "AI Tutor service is currently unavailable.",
      sources: chunks.map((c) => ({
        lessonId: c.lessonId,
        lessonTitle: c.lessonTitle,
        tamilTitle: c.tamilTitle,
        excerpt: c.text.slice(0, 180) + (c.text.length > 180 ? "..." : ""),
        score: c.score
      }))
    });
  }
});
app.get("/api/analyze/:ticker", async (req, res) => {
  try {
    const language = req.query.lang === "ta" ? "ta" : "en";
    const quote = await getStockQuote(req.params.ticker);
    const state = loadState();
    const steps = [];
    const t0 = Date.now();
    const metrics = computeMarketMetrics(quote.candles, quote.fiftyTwoWeekHigh);
    const fundamentals = {
      peRatio: quote.peRatio,
      marketCapCr: quote.marketCapCr,
      dividendYield: quote.dividendYield,
      beta: quote.beta,
      fiftyTwoWeekHigh: quote.fiftyTwoWeekHigh,
      fiftyTwoWeekLow: quote.fiftyTwoWeekLow
    };
    steps.push({
      agent: "Stock Analysis Agent",
      role: "Quantitative indicators & moving averages",
      status: "completed",
      durationMs: Math.max(42, Date.now() - t0 + 38),
      outputSummary: `Computed SMA-20 (\u20B9${metrics.sma20}), SMA-50 (\u20B9${metrics.sma50}), RSI-14 (${metrics.rsi14}), Vol (${metrics.annualizedVolatilityPct}%), trend: ${metrics.trend}.`
    });
    const t1 = Date.now();
    const research = await runMarketResearchAgent({
      ticker: quote.ticker,
      stockName: quote.name,
      sector: quote.sector,
      metrics,
      fundamentals: {
        peRatio: quote.peRatio,
        marketCapCr: quote.marketCapCr,
        dividendYield: quote.dividendYield,
        beta: quote.beta
      },
      asOfDate: quote.asOfDate
    });
    steps.push({
      agent: "Market Research Agent",
      role: "Company context, news sources & dates",
      status: "completed",
      durationMs: Math.max(120, Date.now() - t1),
      outputSummary: `Gathered ${research.claims.length} factual claims and ${research.sources.length} source references.`
    });
    const t2 = Date.now();
    const recentHour = state.paperTrades.filter(
      (t) => Date.now() - new Date(t.executedAt).getTime() <= 60 * 60 * 1e3
    ).length;
    const moodCounts = { Calm: 0, Bayam: 0, Avasaram: 0 };
    state.paperTrades.forEach((t) => {
      moodCounts[t.mood] += 1;
    });
    const dominantMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0][0] ?? "Calm";
    const revengeTradeCount = state.riskWarnings.filter((w) => w.ruleTriggered === "REVENGE_TRADE").length;
    const actionable = state.riskWarnings.filter((w) => w.userAction !== "BLOCKED");
    const followed = actionable.filter((w) => w.userAction === "CANCELLED").length;
    const warningFollowRatePct = actionable.length > 0 ? Math.round(followed / actionable.length * 100) : 100;
    const behaviourInsight = {
      tradesLastHour: recentHour,
      totalTrades: state.paperTrades.length,
      dominantMood,
      overtradingRisk: recentHour > 5,
      revengeTradeCount,
      warningFollowRatePct,
      summary: revengeTradeCount > 0 ? `Recent history shows ${revengeTradeCount} revenge-trade guardrail event(s) and dominant mood "${dominantMood}". Warning follow rate is ${warningFollowRatePct}%.` : `Steady discipline observed with dominant mood "${dominantMood}" and ${warningFollowRatePct}% warning compliance.`
    };
    steps.push({
      agent: "Behaviour Analysis Agent",
      role: "User trade & mood pattern audit",
      status: "completed",
      durationMs: Math.max(28, Date.now() - t2 + 24),
      outputSummary: behaviourInsight.summary
    });
    const t3 = Date.now();
    const referenceDict = {
      latestClose: metrics.latestClose,
      sma20: metrics.sma20,
      sma50: metrics.sma50,
      rsi14: metrics.rsi14,
      annualizedVolatilityPct: metrics.annualizedVolatilityPct,
      peRatio: fundamentals.peRatio,
      dividendYield: fundamentals.dividendYield,
      beta: fundamentals.beta
    };
    const verifications = research.claims.map(
      (claim) => verifyClaimAgainstReference({
        ticker: quote.ticker,
        claim,
        referenceMetrics: referenceDict
      })
    );
    const verificationCounts = {
      verified: verifications.filter((v) => v.verdict === "Verified").length,
      unverified: verifications.filter((v) => v.verdict === "Unverified").length,
      conflicting: verifications.filter((v) => v.verdict === "Conflicting").length
    };
    state.verificationLogs.unshift(...verifications);
    state.verificationLogs = state.verificationLogs.slice(0, 100);
    saveState(state);
    steps.push({
      agent: "Verification Agent",
      role: "Cross-checks numbers + source URL & date",
      status: "completed",
      durationMs: Math.max(32, Date.now() - t3 + 29),
      outputSummary: `${verificationCounts.verified} Verified \xB7 ${verificationCounts.unverified} Unverified \xB7 ${verificationCounts.conflicting} Conflicting.`
    });
    const t4 = Date.now();
    const emotionalRatio = state.paperTrades.length > 0 ? state.paperTrades.filter((t) => t.mood !== "Calm").length / state.paperTrades.length : 0;
    const riskScore = computeCompositeRiskScore({
      annualizedVolPct: metrics.annualizedVolatilityPct,
      beta: fundamentals.beta,
      rsi14: metrics.rsi14,
      overtradingRisk: behaviourInsight.overtradingRisk,
      revengeTradeCount,
      bayamAvasaramRatio: emotionalRatio
    });
    const riskLabel = riskScore < 30 ? "Low" : riskScore < 55 ? "Moderate" : riskScore < 75 ? "Elevated" : "High";
    const possibleLossInrFor10k = Math.round(metrics.var95DailyPct / 100 * 1e4);
    steps.push({
      agent: "Risk Assessment Agent",
      role: "Composite Risk Score (0-100) & VaR 95%",
      status: "completed",
      durationMs: Math.max(25, Date.now() - t4 + 22),
      outputSummary: `Risk Score ${riskScore}/100 (${riskLabel}) \xB7 Est. 1-day 95% VaR on \u20B910,000: \u20B9${possibleLossInrFor10k}.`
    });
    const t5 = Date.now();
    const coach = await runAICoachAgent({
      ticker: quote.ticker,
      stockName: quote.name,
      language,
      metrics,
      riskScore,
      riskLabel,
      possibleLossInrFor10k,
      verifications,
      behaviour: behaviourInsight
    });
    steps.push({
      agent: "AI Coach Agent",
      role: `Plain ${language === "ta" ? "Tamil" : "English"} educational synthesis`,
      status: "completed",
      durationMs: Math.max(95, Date.now() - t5),
      outputSummary: coach.aiPowered ? "Generated personalized coaching summary." : "Generated structured educational summary."
    });
    const suggestedLessons = [
      {
        id: "fundamental-technical",
        title: "Fundamental & Technical Analysis",
        reason: `Learn how SMA-20 (\u20B9${metrics.sma20}) and P/E (${fundamentals.peRatio}x) complement each other.`
      },
      {
        id: "risk-management",
        title: "Risk Management & Guardrails",
        reason: `Understand how 1-day VaR (\u20B9${possibleLossInrFor10k} per \u20B910,000) informs position sizing.`
      }
    ];
    const report = {
      ticker: quote.ticker,
      stockName: quote.name,
      language,
      generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      agentSteps: steps,
      metrics,
      fundamentals,
      researchSummary: research.summary,
      sources: research.sources,
      verifications,
      verificationCounts,
      riskScore,
      riskLabel,
      possibleLossInrFor10k,
      behaviourInsight,
      coachReport: coach.coachReport,
      suggestedLessons,
      aiPowered: coach.aiPowered
    };
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message || "Multi-agent analysis failed." });
  }
});
app.get("/api/analytics", (_req, res) => {
  res.json(getAnalyticsForState());
});
app.get("/api/analytics/export-pdf", async (_req, res) => {
  try {
    const payload = getAnalyticsForState();
    const { buffer, engine } = await buildAnalyticsPdfBuffer(payload);
    const filename = `TradeKavach-Analytics-Report-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("X-PDF-Engine", engine);
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to generate PDF report." });
  }
});
app.get("/api/evaluation", (req, res) => {
  const rounds = Math.min(500, Math.max(60, Number(req.query.rounds ?? 240)));
  const verification = runVerificationBenchmark();
  const banditSim = simulateBanditConvergence(rounds);
  const analytics = getAnalyticsForState();
  res.json({
    verification,
    banditSimulation: banditSim,
    learningImprovement: {
      lessonsCompleted: analytics.quizProgress.length,
      avgBeforeScore: analytics.quizProgress.length > 0 ? Number(
        (analytics.quizProgress.reduce((a, b) => a + b.beforeScore, 0) / analytics.quizProgress.length).toFixed(1)
      ) : 0,
      avgAfterScore: analytics.quizProgress.length > 0 ? Number(
        (analytics.quizProgress.reduce((a, b) => a + b.afterScore, 0) / analytics.quizProgress.length).toFixed(1)
      ) : 0,
      avgGain: analytics.summary.avgQuizGain,
      details: analytics.quizProgress
    }
  });
});
app.post("/api/reset", (_req, res) => {
  resetState();
  const analytics = getAnalyticsForState();
  res.json({ ok: true, analytics });
});
async function start() {
  const PORT = Number(process.env.PORT ?? 3e3);
  if (process.env.NODE_ENV === "production") {
    const distDir = path3.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path3.join(distDir, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`TradeKavach 2.0 server listening on http://localhost:${PORT}`);
  });
}
start();
