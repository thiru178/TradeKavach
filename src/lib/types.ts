export type Mood = 'Calm' | 'Bayam' | 'Avasaram';
export type TradeSide = 'BUY' | 'SELL';
export type Language = 'en' | 'ta';
export type BanditArmName = 'text_warning' | 'tamil_voice_warning' | 'wait_timer_60s';
export type WarningRule = 'REVENGE_TRADE' | 'OVERTRADING' | 'DAILY_LIMIT';
export type WarningAction = 'CANCELLED' | 'PROCEEDED' | 'BLOCKED';
export type VerificationVerdict = 'Verified' | 'Unverified' | 'Conflicting';

export interface UserProfile {
  id: string;
  displayName: string;
  preferredLanguage: Language;
  virtualBalance: number;
  dailyTradeLimit: number;
  dailyLossLimit: number;
  createdAt: string;
}

export interface PaperTrade {
  id: string;
  userId: string;
  ticker: string;
  side: TradeSide;
  quantity: number;
  price: number;
  orderValue: number;
  realizedPnl: number;
  mood: Mood;
  warningTriggered: boolean;
  warningAction: WarningAction | null;
  executedAt: string;
}

export interface MoodLog {
  id: string;
  userId: string;
  ticker: string;
  mood: Mood;
  note?: string;
  loggedAt: string;
}

export interface RiskWarning {
  id: string;
  userId: string;
  ticker: string;
  ruleTriggered: WarningRule;
  warningStyle: BanditArmName;
  messageEn: string;
  messageTa: string;
  userAction: WarningAction;
  reward: 0 | 1;
  estimatedExposure: number;
  estimatedSaved: number;
  createdAt: string;
}

export interface QuizScore {
  id: string;
  userId: string;
  lessonId: string;
  lessonTitle: string;
  beforeScore: number;
  afterScore: number;
  questionsCount: number;
  recordedAt: string;
}

export interface VerificationLog {
  id: string;
  ticker: string;
  claimText: string;
  claimedMetric: string;
  claimedValue: number | null;
  referenceValue: number | null;
  sourceUrl: string | null;
  sourceDate: string | null;
  verdict: VerificationVerdict;
  reason: string;
  verifiedAt: string;
}

export interface BanditArmStat {
  armName: BanditArmName;
  pulls: number;
  rewards: number;
  updatedAt: string;
}

export interface Holding {
  ticker: string;
  name: string;
  quantity: number;
  avgPrice: number;
  currentPrice: number;
  marketValue: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
}

export interface StockCandle {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  sma20: number | null;
  sma50: number | null;
}

export interface StockQuote {
  ticker: string;
  name: string;
  sector: string;
  exchange: 'NSE';
  price: number;
  previousClose: number;
  change: number;
  changePct: number;
  dayHigh: number;
  dayLow: number;
  peRatio: number;
  marketCapCr: number;
  dividendYield: number;
  beta: number;
  fiftyTwoWeekHigh: number;
  fiftyTwoWeekLow: number;
  description: string;
  dataSource: 'live_study' | 'reference_study';
  asOfDate: string;
  candles: StockCandle[];
}

export interface GuardrailEvaluation {
  triggered: boolean;
  blocked: boolean;
  rule: WarningRule | null;
  rulesTriggered: WarningRule[];
  warningStyle: BanditArmName;
  messageEn: string;
  messageTa: string;
  reasonSummary: string;
  estimatedExposure: number;
  estimatedLossAtRisk: number;
  lastLossAmount: number | null;
  tradesLastHour: number;
  dailyTradesCount: number;
  dailyLossAmount: number;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LessonModule {
  id: string;
  title: string;
  tamilTitle: string;
  category: string;
  readTimeMin: number;
  summary: string;
  tamilSummary: string;
  keyTakeaways: string[];
  contentMarkdown: string;
  preQuiz: QuizQuestion[];
  postQuiz: QuizQuestion[];
}

export interface AnalysisClaimInput {
  claimText: string;
  claimedMetric: string;
  claimedValue: number | null;
  sourceUrl: string | null;
  sourceDate: string | null;
}

export interface TechnicalMetrics {
  latestClose: number;
  sma20: number;
  sma50: number;
  rsi14: number;
  annualizedVolatilityPct: number;
  var95DailyPct: number;
  trend: 'Bullish' | 'Neutral' | 'Bearish';
  distanceFrom52WHighPct: number;
}

export interface BehaviourInsight {
  tradesLastHour: number;
  totalTrades: number;
  dominantMood: Mood;
  overtradingRisk: boolean;
  revengeTradeCount: number;
  warningFollowRatePct: number;
  summary: string;
}

export interface AnalysisReport {
  ticker: string;
  stockName: string;
  language: Language;
  generatedAt: string;
  agentSteps: Array<{
    agent: string;
    role: string;
    status: 'completed';
    durationMs: number;
    outputSummary: string;
  }>;
  metrics: TechnicalMetrics;
  fundamentals: {
    peRatio: number;
    marketCapCr: number;
    dividendYield: number;
    beta: number;
    fiftyTwoWeekHigh: number;
    fiftyTwoWeekLow: number;
  };
  researchSummary: string;
  sources: Array<{ title: string; url: string; date: string }>;
  verifications: VerificationLog[];
  verificationCounts: {
    verified: number;
    unverified: number;
    conflicting: number;
  };
  riskScore: number;
  riskLabel: 'Low' | 'Moderate' | 'Elevated' | 'High';
  possibleLossInrFor10k: number;
  behaviourInsight: BehaviourInsight;
  coachReport: string;
  suggestedLessons: Array<{ id: string; title: string; reason: string }>;
  aiPowered: boolean;
}

export interface MoodStatRow {
  mood: Mood;
  trades: number;
  wins: number;
  winRate: number;
  totalPnl: number;
  avgPnl: number;
}

export interface BanditStatView {
  armName: BanditArmName;
  label: string;
  tamilLabel: string;
  pulls: number;
  rewards: number;
  cancelRate: number;
  ucbScore: number;
  isRecommended: boolean;
}

export interface AnalyticsPayload {
  displayName: string;
  generatedAt: string;
  summary: {
    cashBalance: number;
    holdingsValue: number;
    equity: number;
    totalRealizedPnl: number;
    totalUnrealizedPnl: number;
    totalTrades: number;
    winRate: number;
    riskScore: number;
    avgQuizGain: number;
  };
  warningImpact: {
    totalWarnings: number;
    followed: number;
    ignored: number;
    blocked: number;
    followRate: number;
    estimatedLossSaved: number;
    estimatedExposureAvoided: number;
  };
  moodStats: MoodStatRow[];
  banditStats: BanditStatView[];
  quizProgress: Array<{
    lessonId: string;
    lessonTitle: string;
    shortTitle: string;
    beforeScore: number;
    afterScore: number;
    gain: number;
    recordedAt: string;
  }>;
  holdings: Holding[];
  recentTrades: PaperTrade[];
  recentWarnings: RiskWarning[];
}
