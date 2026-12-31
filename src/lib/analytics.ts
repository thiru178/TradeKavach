import { MOOD_OPTIONS } from './constants';
import { formatBanditStatsView } from './riskEngine';
import type {
  AnalyticsPayload,
  BanditArmStat,
  Holding,
  MoodStatRow,
  PaperTrade,
  QuizScore,
  RiskWarning,
  UserProfile,
} from './types';

export function computeHoldings(
  trades: PaperTrade[],
  priceLookup: (ticker: string) => { price: number; name: string }
): Holding[] {
  const ordered = [...trades].sort(
    (a, b) => new Date(a.executedAt).getTime() - new Date(b.executedAt).getTime()
  );
  const map = new Map<string, { quantity: number; costBasis: number }>();

  for (const t of ordered) {
    const entry = map.get(t.ticker) ?? { quantity: 0, costBasis: 0 };
    if (t.side === 'BUY') {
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

  const holdings: Holding[] = [];
  for (const [ticker, pos] of map.entries()) {
    if (pos.quantity <= 0) continue;
    const avgPrice = pos.costBasis / pos.quantity;
    const quote = priceLookup(ticker);
    const marketValue = pos.quantity * quote.price;
    const unrealizedPnl = (quote.price - avgPrice) * pos.quantity;
    const unrealizedPnlPct = avgPrice > 0 ? (unrealizedPnl / (avgPrice * pos.quantity)) * 100 : 0;

    holdings.push({
      ticker,
      name: quote.name,
      quantity: pos.quantity,
      avgPrice: Number(avgPrice.toFixed(2)),
      currentPrice: Number(quote.price.toFixed(2)),
      marketValue: Number(marketValue.toFixed(2)),
      unrealizedPnl: Number(unrealizedPnl.toFixed(2)),
      unrealizedPnlPct: Number(unrealizedPnlPct.toFixed(2)),
    });
  }

  return holdings.sort((a, b) => b.marketValue - a.marketValue);
}

export function computeCompositeRiskScore(params: {
  annualizedVolPct: number;
  beta: number;
  rsi14: number;
  overtradingRisk?: boolean;
  revengeTradeCount?: number;
  bayamAvasaramRatio?: number;
}): number {
  const volComponent = Math.min(40, (params.annualizedVolPct / 45) * 40);
  const betaComponent = Math.min(20, Math.max(0, (params.beta - 0.5) * 18));
  const rsiExtreme = Math.abs(params.rsi14 - 50) > 20 ? 15 : Math.abs(params.rsi14 - 50) > 10 ? 8 : 3;
  const behaviorComponent =
    (params.overtradingRisk ? 10 : 0) +
    Math.min(10, (params.revengeTradeCount ?? 0) * 5) +
    Math.min(5, Math.round((params.bayamAvasaramRatio ?? 0) * 5));

  return Math.max(8, Math.min(98, Math.round(volComponent + betaComponent + rsiExtreme + behaviorComponent)));
}

export function buildAnalyticsPayload(params: {
  user: UserProfile;
  trades: PaperTrade[];
  warnings: RiskWarning[];
  quizScores: QuizScore[];
  banditStats: BanditArmStat[];
  priceLookup: (ticker: string) => { price: number; name: string };
}): AnalyticsPayload {
  const { user, trades, warnings, quizScores, banditStats, priceLookup } = params;
  const holdings = computeHoldings(trades, priceLookup);
  const holdingsValue = holdings.reduce((acc, h) => acc + h.marketValue, 0);
  const totalUnrealizedPnl = holdings.reduce((acc, h) => acc + h.unrealizedPnl, 0);
  const totalRealizedPnl = trades.reduce((acc, t) => acc + t.realizedPnl, 0);

  const realizedTrades = trades.filter((t) => t.side === 'SELL' || t.realizedPnl !== 0);
  const winningTrades = realizedTrades.filter((t) => t.realizedPnl > 0).length;
  const winRate = realizedTrades.length > 0 ? winningTrades / realizedTrades.length : 0;

  const moodStats: MoodStatRow[] = MOOD_OPTIONS.map((m) => {
    const moodTrades = trades.filter((t) => t.mood === m.id);
    const closedOrPnl = moodTrades.filter((t) => t.side === 'SELL' || t.realizedPnl !== 0);
    const totalPnl = closedOrPnl.reduce((acc, t) => acc + t.realizedPnl, 0);
    const wins = closedOrPnl.filter((t) => t.realizedPnl > 0).length;
    const count = closedOrPnl.length > 0 ? closedOrPnl.length : moodTrades.length;
    return {
      mood: m.id,
      trades: moodTrades.length,
      wins,
      winRate: closedOrPnl.length > 0 ? Number((wins / closedOrPnl.length).toFixed(4)) : 0,
      totalPnl: Number(totalPnl.toFixed(2)),
      avgPnl: count > 0 ? Number((totalPnl / count).toFixed(2)) : 0,
    };
  });

  const followed = warnings.filter((w) => w.userAction === 'CANCELLED').length;
  const ignored = warnings.filter((w) => w.userAction === 'PROCEEDED').length;
  const blocked = warnings.filter((w) => w.userAction === 'BLOCKED').length;
  const actionable = followed + ignored;
  const followRate = actionable > 0 ? followed / actionable : 0;
  const estimatedLossSaved = warnings
    .filter((w) => w.userAction === 'CANCELLED' || w.userAction === 'BLOCKED')
    .reduce((acc, w) => acc + w.estimatedSaved, 0);
  const estimatedExposureAvoided = warnings
    .filter((w) => w.userAction === 'CANCELLED' || w.userAction === 'BLOCKED')
    .reduce((acc, w) => acc + w.estimatedExposure, 0);

  const quizProgress = quizScores.map((q) => ({
    lessonId: q.lessonId,
    lessonTitle: q.lessonTitle,
    shortTitle: q.lessonTitle.split(/[:&—]/)[0].trim().slice(0, 18),
    beforeScore: q.beforeScore,
    afterScore: q.afterScore,
    gain: Number((q.afterScore - q.beforeScore).toFixed(1)),
    recordedAt: q.recordedAt,
  }));

  const avgQuizGain =
    quizProgress.length > 0
      ? Number((quizProgress.reduce((acc, q) => acc + q.gain, 0) / quizProgress.length).toFixed(1))
      : 0;

  const emotionalRatio =
    trades.length > 0
      ? trades.filter((t) => t.mood !== 'Calm').length / trades.length
      : 0;
  const revengeCount = warnings.filter((w) => w.ruleTriggered === 'REVENGE_TRADE').length;
  const recentHourCount = trades.filter(
    (t) => Date.now() - new Date(t.executedAt).getTime() <= 60 * 60 * 1000
  ).length;
  const riskScore = computeCompositeRiskScore({
    annualizedVolPct: 22,
    beta: 1.0,
    rsi14: 54,
    overtradingRisk: recentHourCount > 5,
    revengeTradeCount: revengeCount,
    bayamAvasaramRatio: emotionalRatio,
  });

  return {
    displayName: user.displayName,
    generatedAt: new Date().toISOString(),
    summary: {
      cashBalance: Number(user.virtualBalance.toFixed(2)),
      holdingsValue: Number(holdingsValue.toFixed(2)),
      equity: Number((user.virtualBalance + holdingsValue).toFixed(2)),
      totalRealizedPnl: Number(totalRealizedPnl.toFixed(2)),
      totalUnrealizedPnl: Number(totalUnrealizedPnl.toFixed(2)),
      totalTrades: trades.length,
      winRate: Number(winRate.toFixed(4)),
      riskScore,
      avgQuizGain,
    },
    warningImpact: {
      totalWarnings: warnings.length,
      followed,
      ignored,
      blocked,
      followRate: Number(followRate.toFixed(4)),
      estimatedLossSaved: Number(estimatedLossSaved.toFixed(2)),
      estimatedExposureAvoided: Number(estimatedExposureAvoided.toFixed(2)),
    },
    moodStats,
    banditStats: formatBanditStatsView(banditStats),
    quizProgress,
    holdings,
    recentTrades: [...trades]
      .sort((a, b) => new Date(b.executedAt).getTime() - new Date(a.executedAt).getTime())
      .slice(0, 25),
    recentWarnings: [...warnings]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 20),
  };
}
