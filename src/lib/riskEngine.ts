import {
  BANDIT_ARMS,
  OVERTRADING_MAX_TRADES,
  OVERTRADING_WINDOW_MS,
  REVENGE_WINDOW_MS,
} from './constants';
import type {
  BanditArmName,
  BanditArmStat,
  BanditStatView,
  GuardrailEvaluation,
  Mood,
  PaperTrade,
  WarningRule,
} from './types';

export function buildTamilWarningMessage(params: {
  rule: WarningRule;
  lastLossAmount: number | null;
  tradesLastHour: number;
  dailyTradesCount: number;
  dailyLossAmount: number;
  dailyTradeLimit: number;
  dailyLossLimit: number;
}): { messageEn: string; messageTa: string } {
  const {
    rule,
    lastLossAmount,
    tradesLastHour,
    dailyTradesCount,
    dailyLossAmount,
    dailyTradeLimit,
    dailyLossLimit,
  } = params;

  if (rule === 'DAILY_LIMIT') {
    const lossExceeded = dailyLossAmount >= dailyLossLimit;
    const messageEn = lossExceeded
      ? `Order blocked: You reached your daily loss limit (₹${Math.round(dailyLossAmount)} of ₹${Math.round(dailyLossLimit)}). Pause and review your strategy before trading again.`
      : `Order blocked: You reached your daily trade limit (${dailyTradesCount} of ${dailyTradeLimit} trades). Take a break and study your journal.`;
    const messageTa = lossExceeded
      ? `கவனிங்க! இன்றைய நஷ்ட வரம்பு (₹${Math.round(dailyLossAmount)}) முடிந்துவிட்டது. பாதுகாப்புக்காக இந்த ஆர்டர் தடுக்கப்பட்டுள்ளது. நாளை தெளிவாக திட்டமிட்டு தொடரலாமா?`
      : `கவனிங்க! இன்றைய அதிகபட்ச வர்த்தக எண்ணிக்கை (${dailyTradesCount}/${dailyTradeLimit}) முடிந்துவிட்டது. சற்று ஓய்வு எடுத்து கற்றல் குறிப்புகளைப் பார்க்கலாமா?`;
    return { messageEn, messageTa };
  }

  if (rule === 'REVENGE_TRADE') {
    const loss = Math.max(1, Math.round(lastLossAmount ?? 0));
    const messageEn = `Pause! You had a ₹${loss} loss less than 10 minutes ago. Placing the same or a larger order right now can lead to emotional revenge trading. Wait 10 minutes before deciding?`;
    const messageTa = `கவனிங்க! சற்று முன் ₹${loss} நஷ்டம் ஆனது. உடனடியாக அதே அல்லது பெரிய தொகையில் ஆர்டர் போட வேண்டாம். 10 நிமிடம் கழித்து முடிவு செய்யலாமா?`;
    return { messageEn, messageTa };
  }

  // OVERTRADING
  const messageEn = `Slow down! You have already placed ${tradesLastHour} trades within the past hour (limit: ${OVERTRADING_MAX_TRADES}). Frequent impulsive trades increase risk and fees. Consider taking a short pause.`;
  const messageTa = `கவனிங்க! கடந்த 1 மணி நேரத்தில் ${tradesLastHour} வர்த்தகங்கள் செய்துவிட்டீர்கள். அதிக வர்த்தகம் அவசர முடிவுகளுக்கும் நஷ்டத்திற்கும் வழிவகுக்கும். சற்று நிறுத்தி யோசிக்கலாமா?`;
  return { messageEn, messageTa };
}

export function computeUCB1Score(stat: BanditArmStat, totalPulls: number): number {
  if (stat.pulls === 0) return Number.POSITIVE_INFINITY;
  const meanReward = stat.rewards / stat.pulls;
  const exploration = Math.sqrt((2 * Math.log(Math.max(1, totalPulls))) / stat.pulls);
  return meanReward + exploration;
}

export function selectBanditArm(
  stats: BanditArmStat[],
  options?: { strategy?: 'ucb1' | 'epsilon_greedy'; epsilon?: number; randomValue?: number }
): BanditArmName {
  const strategy = options?.strategy ?? 'ucb1';
  const epsilon = options?.epsilon ?? 0.2;
  const rand = options?.randomValue ?? Math.random();

  const normalized: BanditArmStat[] = BANDIT_ARMS.map((arm) => {
    const found = stats.find((s) => s.armName === arm.id);
    return found ?? { armName: arm.id, pulls: 0, rewards: 0, updatedAt: new Date(0).toISOString() };
  });

  // Always explore unpulled arms first for clean cold-start convergence
  const unpulled = normalized.find((s) => s.pulls === 0);
  if (unpulled) return unpulled.armName;

  if (strategy === 'epsilon_greedy') {
    if (rand < epsilon) {
      const idx = Math.floor(rand * normalized.length * 1000) % normalized.length;
      return normalized[idx].armName;
    }
    let best = normalized[0];
    for (const s of normalized) {
      if (s.rewards / s.pulls > best.rewards / best.pulls) {
        best = s;
      }
    }
    return best.armName;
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

export function formatBanditStatsView(stats: BanditArmStat[]): BanditStatView[] {
  const totalPulls = stats.reduce((acc, s) => acc + s.pulls, 0);
  let bestArm: BanditArmName | null = null;
  let bestRate = -1;

  const rows = BANDIT_ARMS.map((arm) => {
    const found = stats.find((s) => s.armName === arm.id);
    const pulls = found?.pulls ?? 0;
    const rewards = found?.rewards ?? 0;
    const cancelRate = pulls > 0 ? rewards / pulls : 0;
    const ucbScore = pulls > 0 ? computeUCB1Score({ armName: arm.id, pulls, rewards, updatedAt: '' }, Math.max(1, totalPulls)) : 0;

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
      isRecommended: false,
    };
  });

  return rows.map((row) => ({
    ...row,
    isRecommended: row.armName === (bestArm ?? 'tamil_voice_warning'),
  }));
}

export function evaluateRiskGuardrails(params: {
  orderValue: number;
  mood: Mood;
  recentTrades: PaperTrade[];
  dailyTradeLimit: number;
  dailyLossLimit: number;
  banditStats: BanditArmStat[];
  nowMs?: number;
  forceBanditArm?: BanditArmName;
}): GuardrailEvaluation {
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

  const recentLossTrade = params.recentTrades
    .filter((t) => t.realizedPnl < 0 && now - new Date(t.executedAt).getTime() <= REVENGE_WINDOW_MS)
    .sort((a, b) => new Date(b.executedAt).getTime() - new Date(a.executedAt).getTime())[0];

  const rulesTriggered: WarningRule[] = [];

  if (dailyTradesCount >= params.dailyTradeLimit || dailyLossAmount >= params.dailyLossLimit) {
    rulesTriggered.push('DAILY_LIMIT');
  }
  if (recentLossTrade && params.orderValue >= recentLossTrade.orderValue * 0.99) {
    rulesTriggered.push('REVENGE_TRADE');
  }
  if (tradesLastHour >= OVERTRADING_MAX_TRADES) {
    rulesTriggered.push('OVERTRADING');
  }

  const triggered = rulesTriggered.length > 0;
  const blocked = rulesTriggered.includes('DAILY_LIMIT');
  const primaryRule: WarningRule | null = blocked
    ? 'DAILY_LIMIT'
    : rulesTriggered.includes('REVENGE_TRADE')
      ? 'REVENGE_TRADE'
      : rulesTriggered.includes('OVERTRADING')
        ? 'OVERTRADING'
        : null;

  const warningStyle: BanditArmName =
    params.forceBanditArm ?? (triggered ? selectBanditArm(params.banditStats, { strategy: 'ucb1' }) : 'text_warning');

  const lastLossAmount = recentLossTrade ? Math.abs(recentLossTrade.realizedPnl) : null;
  const messages = primaryRule
    ? buildTamilWarningMessage({
        rule: primaryRule,
        lastLossAmount,
        tradesLastHour,
        dailyTradesCount,
        dailyLossAmount,
        dailyTradeLimit: params.dailyTradeLimit,
        dailyLossLimit: params.dailyLossLimit,
      })
    : { messageEn: '', messageTa: '' };

  const moodRiskFactor = params.mood === 'Avasaram' ? 0.08 : params.mood === 'Bayam' ? 0.065 : 0.04;
  const estimatedLossAtRisk = Math.round(params.orderValue * moodRiskFactor);

  return {
    triggered,
    blocked,
    rule: primaryRule,
    rulesTriggered,
    warningStyle,
    messageEn: messages.messageEn,
    messageTa: messages.messageTa,
    reasonSummary: rulesTriggered.join(', '),
    estimatedExposure: Number(params.orderValue.toFixed(2)),
    estimatedLossAtRisk,
    lastLossAmount,
    tradesLastHour,
    dailyTradesCount,
    dailyLossAmount: Number(dailyLossAmount.toFixed(2)),
  };
}

export interface BanditSimulationResult {
  rounds: number;
  trueProbabilities: Record<BanditArmName, number>;
  finalStats: BanditArmStat[];
  convergedArm: BanditArmName;
  expectedBestArm: BanditArmName;
  convergedCorrectly: boolean;
  history: Array<{
    step: number;
    text_warning: number;
    tamil_voice_warning: number;
    wait_timer_60s: number;
    cumulativeRegret: number;
  }>;
}

export function simulateBanditConvergence(
  rounds = 240,
  trueProbabilities: Record<BanditArmName, number> = {
    text_warning: 0.34,
    tamil_voice_warning: 0.72,
    wait_timer_60s: 0.51,
  },
  seed = 42
): BanditSimulationResult {
  // Deterministic PRNG for repeatable evaluation runs
  let s = seed >>> 0;
  const nextRand = () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const stats: BanditArmStat[] = BANDIT_ARMS.map((arm) => ({
    armName: arm.id,
    pulls: 0,
    rewards: 0,
    updatedAt: new Date(0).toISOString(),
  }));

  const expectedBestArm = (Object.entries(trueProbabilities).sort((a, b) => b[1] - a[1])[0][0] as BanditArmName);
  const bestProb = trueProbabilities[expectedBestArm];
  let cumulativeRegret = 0;

  const history: BanditSimulationResult['history'] = [];

  for (let i = 1; i <= rounds; i++) {
    const chosen = selectBanditArm(stats, { strategy: 'ucb1', randomValue: nextRand() });
    const reward = nextRand() < trueProbabilities[chosen] ? 1 : 0;
    cumulativeRegret += bestProb - trueProbabilities[chosen];

    const target = stats.find((x) => x.armName === chosen)!;
    target.pulls += 1;
    target.rewards += reward;

    if (i % 15 === 0 || i === rounds) {
      const rateOf = (name: BanditArmName) => {
        const arm = stats.find((x) => x.armName === name)!;
        return arm.pulls > 0 ? Number(((arm.rewards / arm.pulls) * 100).toFixed(1)) : 0;
      };
      history.push({
        step: i,
        text_warning: rateOf('text_warning'),
        tamil_voice_warning: rateOf('tamil_voice_warning'),
        wait_timer_60s: rateOf('wait_timer_60s'),
        cumulativeRegret: Number(cumulativeRegret.toFixed(2)),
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
    history,
  };
}
