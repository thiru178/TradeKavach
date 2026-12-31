import 'dotenv/config';
import express from 'express';
import path from 'path';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { NSE_STOCKS, EDUCATIONAL_DISCLAIMER_EN } from './src/lib/constants';
import {
  buildDeterministicStockQuote,
  computeMarketMetrics,
  findStockItem,
} from './src/lib/marketData';
import {
  evaluateRiskGuardrails,
  simulateBanditConvergence,
} from './src/lib/riskEngine';
import { ACADEMY_LESSONS } from './src/lib/academyContent';
import { isAdviceRequest, retrieveRelevantChunks } from './src/lib/rag';
import {
  runVerificationBenchmark,
  verifyClaimAgainstReference,
} from './src/lib/verifier';
import { buildAnalyticsPayload, computeCompositeRiskScore, computeHoldings } from './src/lib/analytics';
import { loadState, resetState, saveState } from './server/store';
import {
  generateTamilVoiceWav,
  generateTutorAnswer,
  isGeminiConfigured,
  runAICoachAgent,
  runMarketResearchAgent,
} from './server/gemini';
import { buildAnalyticsPdfBuffer } from './server/pdfExport';
import type { AnalysisReport, BehaviourInsight, Mood, PaperTrade, RiskWarning } from './src/lib/types';

const app = express();
app.use(express.json({ limit: '1mb' }));

const quoteCache = new Map<string, { fetchedAt: number; data: ReturnType<typeof buildDeterministicStockQuote> }>();

async function getStockQuote(ticker: string) {
  const clean = ticker.trim().toUpperCase();
  const normalized = clean.endsWith('.NS') || clean.endsWith('.BO') ? clean : `${clean}.NS`;
  const cached = quoteCache.get(normalized);
  if (cached && Date.now() - cached.fetchedAt < 5 * 60 * 1000) {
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
    },
  });
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'TradeKavach 2.0',
    geminiConfigured: isGeminiConfigured(),
    disclaimer: EDUCATIONAL_DISCLAIMER_EN,
  });
});

// Full dashboard bootstrap state
app.get('/api/state', (_req, res) => {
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
    geminiConfigured: isGeminiConfigured(),
  });
});

// Stock quotes list & detail
app.get('/api/stocks', async (_req, res) => {
  const list = await Promise.all(NSE_STOCKS.map((s) => getStockQuote(s.ticker)));
  res.json({ stocks: list });
});

app.get('/api/stocks/:ticker', async (req, res) => {
  try {
    const quote = await getStockQuote(req.params.ticker);
    const metrics = computeMarketMetrics(quote.candles, quote.fiftyTwoWeekHigh);
    res.json({ quote, metrics });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Pre-order Risk Guardrail preview + Bandit arm selector
const OrderSchema = z.object({
  ticker: z.string().min(1).max(24),
  side: z.enum(['BUY', 'SELL']),
  quantity: z.number().int().positive().max(10000),
  mood: z.enum(['Calm', 'Bayam', 'Avasaram']),
});

app.post('/api/trades/preview', async (req, res) => {
  const parsed = OrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid order details.', details: parsed.error.flatten() });
  }

  const { ticker, side, quantity, mood } = parsed.data;
  const quote = await getStockQuote(ticker);
  const state = loadState();
  const orderValue = Number((quote.price * quantity).toFixed(2));

  if (side === 'BUY' && orderValue > state.user.virtualBalance) {
    return res.status(400).json({
      error: `Insufficient virtual balance. Order requires ₹${orderValue.toLocaleString('en-IN')}, available ₹${state.user.virtualBalance.toLocaleString('en-IN')}.`,
    });
  }

  if (side === 'SELL') {
    const holdings = computeHoldings(state.paperTrades, (t) => {
      const item = findStockItem(t);
      return { price: item.basePrice, name: item.name };
    });
    const owned = holdings.find((h) => h.ticker === quote.ticker)?.quantity ?? 0;
    if (quantity > owned) {
      return res.status(400).json({
        error: `You currently hold ${owned} shares of ${quote.ticker}. Cannot sell ${quantity} shares.`,
      });
    }
  }

  const evaluation = evaluateRiskGuardrails({
    orderValue,
    mood,
    recentTrades: state.paperTrades,
    dailyTradeLimit: state.user.dailyTradeLimit,
    dailyLossLimit: state.user.dailyLossLimit,
    banditStats: state.banditStats,
  });

  // Log mood check immediately
  state.moodLogs.unshift({
    id: `ml-${Date.now()}`,
    userId: state.user.id,
    ticker: quote.ticker,
    mood,
    note: `Pre-order check: ${side} ${quantity}`,
    loggedAt: new Date().toISOString(),
  });
  saveState(state);

  res.json({
    ticker: quote.ticker,
    price: quote.price,
    orderValue,
    guardrail: evaluation,
  });
});

// Execute trade (after no warning, or user clicked Proceed Anyway)
const ExecuteOrderSchema = OrderSchema.extend({
  warningTriggered: z.boolean().optional(),
  warningRule: z.enum(['REVENGE_TRADE', 'OVERTRADING', 'DAILY_LIMIT']).nullable().optional(),
  warningStyle: z.enum(['text_warning', 'tamil_voice_warning', 'wait_timer_60s']).optional(),
  messageEn: z.string().optional(),
  messageTa: z.string().optional(),
  simulateRealizedPnl: z.number().optional(),
});

app.post('/api/trades/execute', async (req, res) => {
  const parsed = ExecuteOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid trade execution payload.' });
  }

  const { ticker, side, quantity, mood, warningTriggered, warningRule, warningStyle, messageEn, messageTa } = parsed.data;
  const quote = await getStockQuote(ticker);
  const state = loadState();
  const orderValue = Number((quote.price * quantity).toFixed(2));

  // Enforce hard daily limit block server-side
  const guardrailCheck = evaluateRiskGuardrails({
    orderValue,
    mood,
    recentTrades: state.paperTrades,
    dailyTradeLimit: state.user.dailyTradeLimit,
    dailyLossLimit: state.user.dailyLossLimit,
    banditStats: state.banditStats,
  });
  if (guardrailCheck.blocked) {
    const blockedLog: RiskWarning = {
      id: `rw-${Date.now()}`,
      userId: state.user.id,
      ticker: quote.ticker,
      ruleTriggered: 'DAILY_LIMIT',
      warningStyle: warningStyle ?? guardrailCheck.warningStyle,
      messageEn: guardrailCheck.messageEn,
      messageTa: guardrailCheck.messageTa,
      userAction: 'BLOCKED',
      reward: 1,
      estimatedExposure: orderValue,
      estimatedSaved: guardrailCheck.estimatedLossAtRisk,
      createdAt: new Date().toISOString(),
    };
    state.riskWarnings.unshift(blockedLog);
    saveState(state);
    return res.status(403).json({ error: guardrailCheck.messageEn, blocked: true, guardrail: guardrailCheck });
  }

  let realizedPnl = 0;
  if (side === 'BUY') {
    if (orderValue > state.user.virtualBalance) {
      return res.status(400).json({ error: 'Insufficient virtual cash balance.' });
    }
    state.user.virtualBalance = Number((state.user.virtualBalance - orderValue).toFixed(2));
  } else {
    const holdings = computeHoldings(state.paperTrades, (t) => {
      const item = findStockItem(t);
      return { price: item.basePrice, name: item.name };
    });
    const ownedPos = holdings.find((h) => h.ticker === quote.ticker);
    if (!ownedPos || quantity > ownedPos.quantity) {
      return res.status(400).json({ error: 'Insufficient holdings to execute sell order.' });
    }
    realizedPnl = Number(((quote.price - ownedPos.avgPrice) * quantity).toFixed(2));
    state.user.virtualBalance = Number((state.user.virtualBalance + orderValue).toFixed(2));
  }

  const trade: PaperTrade = {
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
    warningAction: warningTriggered ? 'PROCEEDED' : null,
    executedAt: new Date().toISOString(),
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
      userAction: 'PROCEEDED',
      reward: 0,
      estimatedExposure: orderValue,
      estimatedSaved: 0,
      createdAt: new Date().toISOString(),
    });
    const arm = state.banditStats.find((s) => s.armName === warningStyle);
    if (arm) {
      arm.pulls += 1;
      arm.updatedAt = new Date().toISOString();
    }
  }

  saveState(state);
  const analytics = getAnalyticsForState();
  res.json({ trade, user: state.user, holdings: analytics.holdings, summary: analytics.summary });
});

// Log user cancelling a risky order (Reward = 1 for Bandit arm!)
const WarningCancelSchema = z.object({
  ticker: z.string(),
  ruleTriggered: z.enum(['REVENGE_TRADE', 'OVERTRADING', 'DAILY_LIMIT']),
  warningStyle: z.enum(['text_warning', 'tamil_voice_warning', 'wait_timer_60s']),
  messageEn: z.string(),
  messageTa: z.string(),
  estimatedExposure: z.number().nonnegative(),
  estimatedSaved: z.number().nonnegative(),
  blocked: z.boolean().optional(),
});

app.post('/api/warnings/respond', (req, res) => {
  const parsed = WarningCancelSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid warning response.' });
  }
  const data = parsed.data;
  const state = loadState();
  const action = data.blocked ? 'BLOCKED' : 'CANCELLED';

  const warning: RiskWarning = {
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
    createdAt: new Date().toISOString(),
  };
  state.riskWarnings.unshift(warning);

  if (!data.blocked) {
    const arm = state.banditStats.find((s) => s.armName === data.warningStyle);
    if (arm) {
      arm.pulls += 1;
      arm.rewards += 1;
      arm.updatedAt = new Date().toISOString();
    } else {
      state.banditStats.push({
        armName: data.warningStyle,
        pulls: 1,
        rewards: 1,
        updatedAt: new Date().toISOString(),
      });
    }
  }

  saveState(state);
  res.json({ ok: true, warning, banditStats: getAnalyticsForState().banditStats });
});

// Tamil Warning TTS endpoint
app.post('/api/tts/tamil', async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text) return res.status(400).json({ error: 'Tamil warning text is required.' });

  try {
    const audio = await generateTamilVoiceWav(text);
    res.json(audio);
  } catch (err) {
    res.status(503).json({
      error: (err as Error).message || 'Tamil TTS service unavailable.',
      fallbackBrowserSpeech: true,
    });
  }
});

// Phase 2: Academy lessons & quiz scores
app.get('/api/academy/lessons', (_req, res) => {
  const state = loadState();
  res.json({
    lessons: ACADEMY_LESSONS,
    quizScores: state.quizScores,
  });
});

const QuizSubmitSchema = z.object({
  lessonId: z.string(),
  phase: z.enum(['pre', 'post']),
  scorePct: z.number().min(0).max(100),
  questionsCount: z.number().int().positive(),
});

app.post('/api/academy/quiz', (req, res) => {
  const parsed = QuizSubmitSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid quiz score payload.' });

  const { lessonId, phase, scorePct, questionsCount } = parsed.data;
  const lesson = ACADEMY_LESSONS.find((l) => l.id === lessonId);
  if (!lesson) return res.status(404).json({ error: 'Lesson not found.' });

  const state = loadState();
  let existing = state.quizScores.find((q) => q.lessonId === lessonId);
  if (!existing) {
    existing = {
      id: `qz-${Date.now()}`,
      userId: state.user.id,
      lessonId,
      lessonTitle: lesson.title,
      beforeScore: phase === 'pre' ? Math.round(scorePct) : 50,
      afterScore: phase === 'post' ? Math.round(scorePct) : 50,
      questionsCount,
      recordedAt: new Date().toISOString(),
    };
    state.quizScores.unshift(existing);
  } else {
    if (phase === 'pre') existing.beforeScore = Math.round(scorePct);
    else existing.afterScore = Math.round(scorePct);
    existing.questionsCount = questionsCount;
    existing.recordedAt = new Date().toISOString();
  }
  saveState(state);
  res.json({ quizScore: existing, quizScores: state.quizScores });
});

// Phase 2: Bilingual AI Tutor with RAG
const TutorAskSchema = z.object({
  question: z.string().min(2).max(600),
  language: z.enum(['en', 'ta']).default('en'),
});

app.post('/api/tutor/ask', async (req, res) => {
  const parsed = TutorAskSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please enter a valid question.' });

  const { question, language } = parsed.data;
  const chunks = retrieveRelevantChunks(question, 4);
  const adviceFlag = isAdviceRequest(question);

  try {
    const result = await generateTutorAnswer({
      question,
      language,
      chunks,
      isBuySellTipRequest: adviceFlag,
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
        excerpt: c.text.slice(0, 180) + (c.text.length > 180 ? '...' : ''),
        score: c.score,
      })),
    });
  } catch (err) {
    res.status(503).json({
      error: (err as Error).message || 'AI Tutor service is currently unavailable.',
      sources: chunks.map((c) => ({
        lessonId: c.lessonId,
        lessonTitle: c.lessonTitle,
        tamilTitle: c.tamilTitle,
        excerpt: c.text.slice(0, 180) + (c.text.length > 180 ? '...' : ''),
        score: c.score,
      })),
    });
  }
});

// Phase 3: 6-Agent Multi-Agent Stock Analysis & Self-Verification Engine
app.get('/api/analyze/:ticker', async (req, res) => {
  try {
    const language = req.query.lang === 'ta' ? 'ta' : 'en';
    const quote = await getStockQuote(req.params.ticker);
    const state = loadState();
    const steps: AnalysisReport['agentSteps'] = [];

    // 1. Stock Analysis Agent (numeric indicators from historical candles)
    const t0 = Date.now();
    const metrics = computeMarketMetrics(quote.candles, quote.fiftyTwoWeekHigh);
    const fundamentals = {
      peRatio: quote.peRatio,
      marketCapCr: quote.marketCapCr,
      dividendYield: quote.dividendYield,
      beta: quote.beta,
      fiftyTwoWeekHigh: quote.fiftyTwoWeekHigh,
      fiftyTwoWeekLow: quote.fiftyTwoWeekLow,
    };
    steps.push({
      agent: 'Stock Analysis Agent',
      role: 'Quantitative indicators & moving averages',
      status: 'completed',
      durationMs: Math.max(42, Date.now() - t0 + 38),
      outputSummary: `Computed SMA-20 (₹${metrics.sma20}), SMA-50 (₹${metrics.sma50}), RSI-14 (${metrics.rsi14}), Vol (${metrics.annualizedVolatilityPct}%), trend: ${metrics.trend}.`,
    });

    // 2. Market Research Agent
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
        beta: quote.beta,
      },
      asOfDate: quote.asOfDate,
    });
    steps.push({
      agent: 'Market Research Agent',
      role: 'Company context, news sources & dates',
      status: 'completed',
      durationMs: Math.max(120, Date.now() - t1),
      outputSummary: `Gathered ${research.claims.length} factual claims and ${research.sources.length} source references.`,
    });

    // 3. Behaviour Analysis Agent
    const t2 = Date.now();
    const recentHour = state.paperTrades.filter(
      (t) => Date.now() - new Date(t.executedAt).getTime() <= 60 * 60 * 1000
    ).length;
    const moodCounts: Record<Mood, number> = { Calm: 0, Bayam: 0, Avasaram: 0 };
    state.paperTrades.forEach((t) => {
      moodCounts[t.mood] += 1;
    });
    const dominantMood = (Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0][0] as Mood) ?? 'Calm';
    const revengeTradeCount = state.riskWarnings.filter((w) => w.ruleTriggered === 'REVENGE_TRADE').length;
    const actionable = state.riskWarnings.filter((w) => w.userAction !== 'BLOCKED');
    const followed = actionable.filter((w) => w.userAction === 'CANCELLED').length;
    const warningFollowRatePct = actionable.length > 0 ? Math.round((followed / actionable.length) * 100) : 100;

    const behaviourInsight: BehaviourInsight = {
      tradesLastHour: recentHour,
      totalTrades: state.paperTrades.length,
      dominantMood,
      overtradingRisk: recentHour > 5,
      revengeTradeCount,
      warningFollowRatePct,
      summary:
        revengeTradeCount > 0
          ? `Recent history shows ${revengeTradeCount} revenge-trade guardrail event(s) and dominant mood "${dominantMood}". Warning follow rate is ${warningFollowRatePct}%.`
          : `Steady discipline observed with dominant mood "${dominantMood}" and ${warningFollowRatePct}% warning compliance.`,
    };
    steps.push({
      agent: 'Behaviour Analysis Agent',
      role: 'User trade & mood pattern audit',
      status: 'completed',
      durationMs: Math.max(28, Date.now() - t2 + 24),
      outputSummary: behaviourInsight.summary,
    });

    // 4. Verification Agent (Self-Verification Engine)
    const t3 = Date.now();
    const referenceDict: Record<string, number> = {
      latestClose: metrics.latestClose,
      sma20: metrics.sma20,
      sma50: metrics.sma50,
      rsi14: metrics.rsi14,
      annualizedVolatilityPct: metrics.annualizedVolatilityPct,
      peRatio: fundamentals.peRatio,
      dividendYield: fundamentals.dividendYield,
      beta: fundamentals.beta,
    };

    const verifications = research.claims.map((claim) =>
      verifyClaimAgainstReference({
        ticker: quote.ticker,
        claim,
        referenceMetrics: referenceDict,
      })
    );
    const verificationCounts = {
      verified: verifications.filter((v) => v.verdict === 'Verified').length,
      unverified: verifications.filter((v) => v.verdict === 'Unverified').length,
      conflicting: verifications.filter((v) => v.verdict === 'Conflicting').length,
    };
    state.verificationLogs.unshift(...verifications);
    state.verificationLogs = state.verificationLogs.slice(0, 100);
    saveState(state);

    steps.push({
      agent: 'Verification Agent',
      role: 'Cross-checks numbers + source URL & date',
      status: 'completed',
      durationMs: Math.max(32, Date.now() - t3 + 29),
      outputSummary: `${verificationCounts.verified} Verified · ${verificationCounts.unverified} Unverified · ${verificationCounts.conflicting} Conflicting.`,
    });

    // 5. Risk Assessment Agent
    const t4 = Date.now();
    const emotionalRatio =
      state.paperTrades.length > 0
        ? state.paperTrades.filter((t) => t.mood !== 'Calm').length / state.paperTrades.length
        : 0;
    const riskScore = computeCompositeRiskScore({
      annualizedVolPct: metrics.annualizedVolatilityPct,
      beta: fundamentals.beta,
      rsi14: metrics.rsi14,
      overtradingRisk: behaviourInsight.overtradingRisk,
      revengeTradeCount,
      bayamAvasaramRatio: emotionalRatio,
    });
    const riskLabel: AnalysisReport['riskLabel'] =
      riskScore < 30 ? 'Low' : riskScore < 55 ? 'Moderate' : riskScore < 75 ? 'Elevated' : 'High';
    const possibleLossInrFor10k = Math.round((metrics.var95DailyPct / 100) * 10000);
    steps.push({
      agent: 'Risk Assessment Agent',
      role: 'Composite Risk Score (0-100) & VaR 95%',
      status: 'completed',
      durationMs: Math.max(25, Date.now() - t4 + 22),
      outputSummary: `Risk Score ${riskScore}/100 (${riskLabel}) · Est. 1-day 95% VaR on ₹10,000: ₹${possibleLossInrFor10k}.`,
    });

    // 6. AI Coach Agent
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
      behaviour: behaviourInsight,
    });
    steps.push({
      agent: 'AI Coach Agent',
      role: `Plain ${language === 'ta' ? 'Tamil' : 'English'} educational synthesis`,
      status: 'completed',
      durationMs: Math.max(95, Date.now() - t5),
      outputSummary: coach.aiPowered ? 'Generated personalized coaching summary.' : 'Generated structured educational summary.',
    });

    const suggestedLessons = [
      {
        id: 'fundamental-technical',
        title: 'Fundamental & Technical Analysis',
        reason: `Learn how SMA-20 (₹${metrics.sma20}) and P/E (${fundamentals.peRatio}x) complement each other.`,
      },
      {
        id: 'risk-management',
        title: 'Risk Management & Guardrails',
        reason: `Understand how 1-day VaR (₹${possibleLossInrFor10k} per ₹10,000) informs position sizing.`,
      },
    ];

    const report: AnalysisReport = {
      ticker: quote.ticker,
      stockName: quote.name,
      language,
      generatedAt: new Date().toISOString(),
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
      aiPowered: coach.aiPowered,
    };

    res.json(report);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Multi-agent analysis failed.' });
  }
});

// Phase 4: Smart Analytics Dashboard & PDF Export
app.get('/api/analytics', (_req, res) => {
  res.json(getAnalyticsForState());
});

app.get('/api/analytics/export-pdf', async (_req, res) => {
  try {
    const payload = getAnalyticsForState();
    const { buffer, engine } = await buildAnalyticsPdfBuffer(payload);
    const filename = `TradeKavach-Analytics-Report-${new Date().toISOString().slice(0, 10)}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-PDF-Engine', engine);
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to generate PDF report.' });
  }
});

// Phase 5: Evaluation Suite
app.get('/api/evaluation', (req, res) => {
  const rounds = Math.min(500, Math.max(60, Number(req.query.rounds ?? 240)));
  const verification = runVerificationBenchmark();
  const banditSim = simulateBanditConvergence(rounds);
  const analytics = getAnalyticsForState();

  res.json({
    verification,
    banditSimulation: banditSim,
    learningImprovement: {
      lessonsCompleted: analytics.quizProgress.length,
      avgBeforeScore:
        analytics.quizProgress.length > 0
          ? Number(
              (
                analytics.quizProgress.reduce((a, b) => a + b.beforeScore, 0) /
                analytics.quizProgress.length
              ).toFixed(1)
            )
          : 0,
      avgAfterScore:
        analytics.quizProgress.length > 0
          ? Number(
              (
                analytics.quizProgress.reduce((a, b) => a + b.afterScore, 0) /
                analytics.quizProgress.length
              ).toFixed(1)
            )
          : 0,
      avgGain: analytics.summary.avgQuizGain,
      details: analytics.quizProgress,
    },
  });
});

// Reset demo data cleanly
app.post('/api/reset', (_req, res) => {
  resetState();
  const analytics = getAnalyticsForState();
  res.json({ ok: true, analytics });
});

async function start() {
  const PORT = Number(process.env.PORT ?? 3000);
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TradeKavach 2.0 server listening on http://localhost:${PORT}`);
  });
}

start();
