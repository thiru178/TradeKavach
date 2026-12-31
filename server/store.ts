import fs from 'fs';
import path from 'path';
import {
  DEFAULT_DAILY_LOSS_LIMIT,
  DEFAULT_DAILY_TRADE_LIMIT,
  DEFAULT_VIRTUAL_BALANCE,
} from '../src/lib/constants';
import type {
  BanditArmStat,
  MoodLog,
  PaperTrade,
  QuizScore,
  RiskWarning,
  UserProfile,
  VerificationLog,
} from '../src/lib/types';

export interface DatabaseState {
  user: UserProfile;
  paperTrades: PaperTrade[];
  moodLogs: MoodLog[];
  riskWarnings: RiskWarning[];
  quizScores: QuizScore[];
  verificationLogs: VerificationLog[];
  banditStats: BanditArmStat[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'tradekavach.json');

function createSeedState(): DatabaseState {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000).toISOString();
  const daysAgo = (d: number) => new Date(now - d * 24 * 60 * 60 * 1000).toISOString();

  const user: UserProfile = {
    id: 'user-demo-1',
    displayName: 'Ananya Sundaram',
    preferredLanguage: 'en',
    virtualBalance: DEFAULT_VIRTUAL_BALANCE - 18420.5 + 1460, // cash after open holdings + realized P&L
    dailyTradeLimit: DEFAULT_DAILY_TRADE_LIMIT,
    dailyLossLimit: DEFAULT_DAILY_LOSS_LIMIT,
    createdAt: daysAgo(14),
  };

  const paperTrades: PaperTrade[] = [
    {
      id: 'tr-1',
      userId: user.id,
      ticker: 'RELIANCE.NS',
      side: 'BUY',
      quantity: 8,
      price: 1265.0,
      orderValue: 10120.0,
      realizedPnl: 0,
      mood: 'Calm',
      warningTriggered: false,
      warningAction: null,
      executedAt: daysAgo(9),
    },
    {
      id: 'tr-2',
      userId: user.id,
      ticker: 'TCS.NS',
      side: 'BUY',
      quantity: 4,
      price: 4040.0,
      orderValue: 16160.0,
      realizedPnl: 0,
      mood: 'Calm',
      warningTriggered: false,
      warningAction: null,
      executedAt: daysAgo(7),
    },
    {
      id: 'tr-3',
      userId: user.id,
      ticker: 'TCS.NS',
      side: 'SELL',
      quantity: 2,
      price: 4165.0,
      orderValue: 8330.0,
      realizedPnl: 250.0,
      mood: 'Calm',
      warningTriggered: false,
      warningAction: null,
      executedAt: daysAgo(5),
    },
    {
      id: 'tr-4',
      userId: user.id,
      ticker: 'INFY.NS',
      side: 'BUY',
      quantity: 6,
      price: 1922.0,
      orderValue: 11532.0,
      realizedPnl: 0,
      mood: 'Avasaram',
      warningTriggered: false,
      warningAction: null,
      executedAt: daysAgo(4),
    },
    {
      id: 'tr-5',
      userId: user.id,
      ticker: 'INFY.NS',
      side: 'SELL',
      quantity: 6,
      price: 1852.0,
      orderValue: 11112.0,
      realizedPnl: -420.0,
      mood: 'Bayam',
      warningTriggered: true,
      warningAction: 'PROCEEDED',
      executedAt: daysAgo(4),
    },
    {
      id: 'tr-6',
      userId: user.id,
      ticker: 'HDFCBANK.NS',
      side: 'BUY',
      quantity: 6,
      price: 1690.0,
      orderValue: 10140.0,
      realizedPnl: 0,
      mood: 'Calm',
      warningTriggered: false,
      warningAction: null,
      executedAt: daysAgo(3),
    },
    {
      id: 'tr-7',
      userId: user.id,
      ticker: 'HDFCBANK.NS',
      side: 'SELL',
      quantity: 6,
      price: 1758.0,
      orderValue: 10548.0,
      realizedPnl: 408.0,
      mood: 'Calm',
      warningTriggered: false,
      warningAction: null,
      executedAt: daysAgo(2),
    },
    {
      id: 'tr-8',
      userId: user.id,
      ticker: 'ICICIBANK.NS',
      side: 'BUY',
      quantity: 10,
      price: 1325.0,
      orderValue: 13250.0,
      realizedPnl: 0,
      mood: 'Avasaram',
      warningTriggered: true,
      warningAction: 'PROCEEDED',
      executedAt: daysAgo(2),
    },
    {
      id: 'tr-9',
      userId: user.id,
      ticker: 'ICICIBANK.NS',
      side: 'SELL',
      quantity: 10,
      price: 1296.0,
      orderValue: 12960.0,
      realizedPnl: -290.0,
      mood: 'Avasaram',
      warningTriggered: true,
      warningAction: 'PROCEEDED',
      executedAt: hoursAgo(26),
    },
    {
      id: 'tr-10',
      userId: user.id,
      ticker: 'ITC.NS',
      side: 'BUY',
      quantity: 20,
      price: 454.0,
      orderValue: 9080.0,
      realizedPnl: 0,
      mood: 'Calm',
      warningTriggered: false,
      warningAction: null,
      executedAt: hoursAgo(18),
    },
    {
      id: 'tr-11',
      userId: user.id,
      ticker: 'ITC.NS',
      side: 'SELL',
      quantity: 20,
      price: 469.6,
      orderValue: 9392.0,
      realizedPnl: 312.0,
      mood: 'Calm',
      warningTriggered: false,
      warningAction: null,
      executedAt: hoursAgo(6),
    },
    {
      id: 'tr-12',
      userId: user.id,
      ticker: 'INFY.NS',
      side: 'BUY',
      quantity: 2,
      price: 1900.0,
      orderValue: 3800.0,
      realizedPnl: 0,
      mood: 'Bayam',
      warningTriggered: false,
      warningAction: null,
      executedAt: hoursAgo(3),
    },
    {
      id: 'tr-13',
      userId: user.id,
      ticker: 'INFY.NS',
      side: 'SELL',
      quantity: 2,
      price: 1810.0,
      orderValue: 3620.0,
      realizedPnl: -180.0,
      mood: 'Bayam',
      warningTriggered: false,
      warningAction: null,
      executedAt: hoursAgo(1.5),
    },
  ];

  // Recompute realistic cash from trades so balance always reconciles accurately
  const netCashFlow = paperTrades.reduce((acc, t) => {
    return t.side === 'BUY' ? acc - t.orderValue : acc + t.orderValue;
  }, 0);
  user.virtualBalance = Number((DEFAULT_VIRTUAL_BALANCE + netCashFlow).toFixed(2));

  const moodLogs: MoodLog[] = paperTrades.map((t) => ({
    id: `ml-${t.id}`,
    userId: user.id,
    ticker: t.ticker,
    mood: t.mood,
    note: `${t.side} ${t.quantity} shares`,
    loggedAt: t.executedAt,
  }));

  const riskWarnings: RiskWarning[] = [
    {
      id: 'rw-1',
      userId: user.id,
      ticker: 'INFY.NS',
      ruleTriggered: 'REVENGE_TRADE',
      warningStyle: 'tamil_voice_warning',
      messageEn: 'Pause! You had a ₹420 loss less than 10 minutes ago.',
      messageTa: 'கவனிங்க! சற்று முன் ₹420 நஷ்டம் ஆனது. 10 நிமிடம் கழித்து முடிவு செய்யலாமா?',
      userAction: 'CANCELLED',
      reward: 1,
      estimatedExposure: 12000,
      estimatedSaved: 960,
      createdAt: daysAgo(4),
    },
    {
      id: 'rw-2',
      userId: user.id,
      ticker: 'ICICIBANK.NS',
      ruleTriggered: 'OVERTRADING',
      warningStyle: 'text_warning',
      messageEn: 'Slow down! You exceeded 5 trades in the past hour.',
      messageTa: 'கவனிங்க! கடந்த 1 மணி நேரத்தில் 5-க்கும் மேற்பட்ட வர்த்தகங்கள் செய்துவிட்டீர்கள்.',
      userAction: 'PROCEEDED',
      reward: 0,
      estimatedExposure: 13250,
      estimatedSaved: 0,
      createdAt: daysAgo(2),
    },
    {
      id: 'rw-3',
      userId: user.id,
      ticker: 'RELIANCE.NS',
      ruleTriggered: 'REVENGE_TRADE',
      warningStyle: 'tamil_voice_warning',
      messageEn: 'Pause! You had a ₹290 loss less than 10 minutes ago.',
      messageTa: 'கவனிங்க! சற்று முன் ₹290 நஷ்டம் ஆனது. 10 நிமிடம் கழித்து முடிவு செய்யலாமா?',
      userAction: 'CANCELLED',
      reward: 1,
      estimatedExposure: 14500,
      estimatedSaved: 1160,
      createdAt: hoursAgo(25),
    },
    {
      id: 'rw-4',
      userId: user.id,
      ticker: 'TCS.NS',
      ruleTriggered: 'OVERTRADING',
      warningStyle: 'wait_timer_60s',
      messageEn: 'Slow down! Cooling-off timer started before next order.',
      messageTa: 'கவனிங்க! அவசர முடிவுகளைத் தவிர்க்க 60 வினாடிகள் காத்திருக்கவும்.',
      userAction: 'CANCELLED',
      reward: 1,
      estimatedExposure: 16500,
      estimatedSaved: 825,
      createdAt: hoursAgo(12),
    },
    {
      id: 'rw-5',
      userId: user.id,
      ticker: 'HDFCBANK.NS',
      ruleTriggered: 'REVENGE_TRADE',
      warningStyle: 'text_warning',
      messageEn: 'Pause! Recent drawdown detected within 10 minutes.',
      messageTa: 'கவனிங்க! சற்று முன் நஷ்டம் ஆனதால் மீண்டும் அவசர ஆர்டர் வேண்டாம்.',
      userAction: 'PROCEEDED',
      reward: 0,
      estimatedExposure: 9800,
      estimatedSaved: 0,
      createdAt: hoursAgo(8),
    },
  ];

  const quizScores: QuizScore[] = [
    {
      id: 'qz-1',
      userId: user.id,
      lessonId: 'stocks-nse-bse',
      lessonTitle: 'Stocks, NSE & BSE Basics',
      beforeScore: 50,
      afterScore: 100,
      questionsCount: 3,
      recordedAt: daysAgo(6),
    },
    {
      id: 'qz-2',
      userId: user.id,
      lessonId: 'mutual-funds-sip',
      lessonTitle: 'Mutual Funds & SIP Discipline',
      beforeScore: 50,
      afterScore: 67,
      questionsCount: 3,
      recordedAt: daysAgo(4),
    },
    {
      id: 'qz-3',
      userId: user.id,
      lessonId: 'risk-management',
      lessonTitle: 'Risk Management & Guardrails',
      beforeScore: 50,
      afterScore: 100,
      questionsCount: 3,
      recordedAt: daysAgo(2),
    },
    {
      id: 'qz-4',
      userId: user.id,
      lessonId: 'fundamental-technical',
      lessonTitle: 'Fundamental & Technical Analysis',
      beforeScore: 33,
      afterScore: 67,
      questionsCount: 3,
      recordedAt: daysAgo(1),
    },
  ];

  const banditStats: BanditArmStat[] = [
    { armName: 'text_warning', pulls: 4, rewards: 1, updatedAt: hoursAgo(8) },
    { armName: 'tamil_voice_warning', pulls: 5, rewards: 4, updatedAt: hoursAgo(12) },
    { armName: 'wait_timer_60s', pulls: 4, rewards: 2, updatedAt: hoursAgo(12) },
  ];

  return {
    user,
    paperTrades,
    moodLogs,
    riskWarnings,
    quizScores,
    verificationLogs: [],
    banditStats,
  };
}

let cachedState: DatabaseState | null = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadState(): DatabaseState {
  if (cachedState) return cachedState;
  ensureDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      cachedState = JSON.parse(raw) as DatabaseState;
      return cachedState;
    } catch {
      // Recover cleanly with seed state if corrupted
    }
  }
  cachedState = createSeedState();
  saveState(cachedState);
  return cachedState;
}

export function saveState(state: DatabaseState): void {
  cachedState = state;
  ensureDir();
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

export function resetState(): DatabaseState {
  const fresh = createSeedState();
  saveState(fresh);
  return fresh;
}
