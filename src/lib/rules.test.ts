import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeterministicStockQuote,
  computeAnnualizedVolatilityPct,
  computeMarketMetrics,
  computeRSI,
  computeSMA,
} from './marketData';
import {
  buildTamilWarningMessage,
  evaluateRiskGuardrails,
  selectBanditArm,
  simulateBanditConvergence,
} from './riskEngine';
import { runVerificationBenchmark, verifyClaimAgainstReference } from './verifier';
import { retrieveRelevantChunks, isAdviceRequest } from './rag';
import { computeCompositeRiskScore, computeHoldings } from './analytics';
import type { PaperTrade } from './types';

function makeTrade(overrides: Partial<PaperTrade>): PaperTrade {
  return {
    id: 't1',
    userId: 'u1',
    ticker: 'RELIANCE.NS',
    side: 'SELL',
    quantity: 10,
    price: 1280,
    orderValue: 12800,
    realizedPnl: -250,
    mood: 'Avasaram',
    warningTriggered: false,
    warningAction: null,
    executedAt: new Date(Date.now() - 3 * 60 * 1000).toISOString(),
    ...overrides,
  };
}

test('computeSMA and computeRSI compute accurate technical series', () => {
  const closes = [10, 12, 14, 16, 18, 20];
  const sma3 = computeSMA(closes, 3);
  assert.equal(sma3[0], null);
  assert.equal(sma3[1], null);
  assert.equal(sma3[2], 12);
  assert.equal(sma3[5], 18);

  const rising = Array.from({ length: 20 }, (_, i) => 100 + i * 2);
  assert.equal(computeRSI(rising, 14), 100);
  const vol = computeAnnualizedVolatilityPct(rising);
  assert.ok(vol > 0);
});

test('deterministic stock quote populates candles and market metrics', () => {
  const quote = buildDeterministicStockQuote('RELIANCE.NS', 65);
  assert.equal(quote.ticker, 'RELIANCE.NS');
  assert.equal(quote.candles.length, 65);
  const metrics = computeMarketMetrics(quote.candles, quote.fiftyTwoWeekHigh);
  assert.ok(metrics.latestClose > 0);
  assert.ok(metrics.sma20 > 0);
  assert.ok(metrics.sma50 > 0);
  assert.ok(metrics.var95DailyPct >= 0);
});

test('revenge trade rule triggers within 10 minutes of a loss for same or larger order', () => {
  const now = Date.now();
  const recentLoss = makeTrade({
    orderValue: 10000,
    realizedPnl: -200,
    executedAt: new Date(now - 4 * 60 * 1000).toISOString(),
  });

  const evalRes = evaluateRiskGuardrails({
    orderValue: 12000,
    mood: 'Avasaram',
    recentTrades: [recentLoss],
    dailyTradeLimit: 10,
    dailyLossLimit: 5000,
    banditStats: [],
    nowMs: now,
  });

  assert.equal(evalRes.triggered, true);
  assert.equal(evalRes.blocked, false);
  assert.equal(evalRes.rule, 'REVENGE_TRADE');
  assert.ok(evalRes.messageTa.includes('200'));
});

test('over-trading rule triggers when more than 5 trades happen in 1 hour', () => {
  const now = Date.now();
  const trades = Array.from({ length: 5 }, (_, i) =>
    makeTrade({
      id: `ot-${i}`,
      realizedPnl: 120,
      executedAt: new Date(now - (i + 1) * 5 * 60 * 1000).toISOString(),
    })
  );

  const evalRes = evaluateRiskGuardrails({
    orderValue: 5000,
    mood: 'Bayam',
    recentTrades: trades,
    dailyTradeLimit: 12,
    dailyLossLimit: 5000,
    banditStats: [],
    nowMs: now,
  });

  assert.equal(evalRes.triggered, true);
  assert.equal(evalRes.blocked, false);
  assert.equal(evalRes.rule, 'OVERTRADING');
});

test('daily limit rule hard-blocks order when loss or trade limit is exceeded', () => {
  const now = Date.now();
  const bigLoss = makeTrade({
    realizedPnl: -5200,
    executedAt: new Date(now - 45 * 60 * 1000).toISOString(),
  });

  const evalRes = evaluateRiskGuardrails({
    orderValue: 2000,
    mood: 'Calm',
    recentTrades: [bigLoss],
    dailyTradeLimit: 10,
    dailyLossLimit: 5000,
    banditStats: [],
    nowMs: now,
  });

  assert.equal(evalRes.triggered, true);
  assert.equal(evalRes.blocked, true);
  assert.equal(evalRes.rule, 'DAILY_LIMIT');
});

test('Tamil warning generator produces dynamic Tamil phrasing', () => {
  const msg = buildTamilWarningMessage({
    rule: 'REVENGE_TRADE',
    lastLossAmount: 200,
    tradesLastHour: 2,
    dailyTradesCount: 2,
    dailyLossAmount: 200,
    dailyTradeLimit: 10,
    dailyLossLimit: 5000,
  });
  assert.ok(msg.messageTa.includes('கவனிங்க'));
  assert.ok(msg.messageTa.includes('200'));
  assert.ok(msg.messageEn.includes('200'));
});

test('Multi-Armed Bandit explores cold-start arms and converges on best warning style', () => {
  const cold = selectBanditArm([]);
  assert.equal(cold, 'text_warning');

  const sim = simulateBanditConvergence(240, {
    text_warning: 0.3,
    tamil_voice_warning: 0.78,
    wait_timer_60s: 0.45,
  });
  assert.equal(sim.convergedArm, 'tamil_voice_warning');
  assert.equal(sim.convergedCorrectly, true);
});

test('Self-Verification Engine never marks claim Verified without valid source URL and date', () => {
  const noSource = verifyClaimAgainstReference({
    ticker: 'RELIANCE.NS',
    claim: {
      claimText: 'Reliance closed at 1284.5',
      claimedMetric: 'latestClose',
      claimedValue: 1284.5,
      sourceUrl: null,
      sourceDate: '2026-12-30',
    },
    referenceMetrics: { latestClose: 1284.5 },
  });
  assert.equal(noSource.verdict, 'Unverified');

  const noDate = verifyClaimAgainstReference({
    ticker: 'RELIANCE.NS',
    claim: {
      claimText: 'Reliance closed at 1284.5',
      claimedMetric: 'latestClose',
      claimedValue: 1284.5,
      sourceUrl: 'https://www.nseindia.com',
      sourceDate: null,
    },
    referenceMetrics: { latestClose: 1284.5 },
  });
  assert.equal(noDate.verdict, 'Unverified');

  const wrongValue = verifyClaimAgainstReference({
    ticker: 'RELIANCE.NS',
    claim: {
      claimText: 'Reliance closed at 1500',
      claimedMetric: 'latestClose',
      claimedValue: 1500,
      sourceUrl: 'https://www.nseindia.com',
      sourceDate: '2026-12-30',
    },
    referenceMetrics: { latestClose: 1284.5 },
  });
  assert.equal(wrongValue.verdict, 'Conflicting');

  const bench = runVerificationBenchmark();
  assert.equal(bench.totalCases, 20);
  assert.equal(bench.precisionPct, 100);
  assert.equal(bench.recallPct, 100);
  assert.equal(bench.accuracyPct, 100);
});

test('RAG retriever matches English & Tamil queries and detects buy/sell tip requests', () => {
  const sipChunks = retrieveRelevantChunks('How does SIP rupee-cost averaging work in mutual funds?', 3);
  assert.equal(sipChunks[0].lessonId, 'mutual-funds-sip');

  const tamilChunks = retrieveRelevantChunks('ஐபிஓ மற்றும் RHP என்றால் என்ன?', 3);
  assert.ok(tamilChunks.some((c) => c.lessonId === 'ipo-primary-market'));

  assert.equal(isAdviceRequest('Should I buy TCS stock today for guaranteed profit?'), true);
  assert.equal(isAdviceRequest('What is the difference between NSE and BSE?'), false);
});

test('holdings and composite risk score compute accurately', () => {
  const trades: PaperTrade[] = [
    makeTrade({ id: 'h1', side: 'BUY', ticker: 'TCS.NS', quantity: 4, price: 4000, realizedPnl: 0, executedAt: '2026-12-28T10:00:00Z' }),
    makeTrade({ id: 'h2', side: 'SELL', ticker: 'TCS.NS', quantity: 1, price: 4200, realizedPnl: 200, executedAt: '2026-12-29T10:00:00Z' }),
  ];
  const holdings = computeHoldings(trades, () => ({ price: 4100, name: 'TCS' }));
  assert.equal(holdings.length, 1);
  assert.equal(holdings[0].quantity, 3);
  assert.equal(holdings[0].unrealizedPnl, 300);

  const score = computeCompositeRiskScore({ annualizedVolPct: 24, beta: 1.1, rsi14: 74, overtradingRisk: true, revengeTradeCount: 1 });
  assert.ok(score >= 40 && score <= 98);
});
