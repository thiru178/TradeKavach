export const EDUCATIONAL_DISCLAIMER_EN =
  'Educational purpose only. Not SEBI-registered investment advice. No buy/sell tips or profit guarantees.';

export const EDUCATIONAL_DISCLAIMER_TA =
  'கல்வி நோக்கத்திற்காக மட்டுமே. SEBI பதிவு செய்யப்பட்ட முதலீட்டு ஆலோசனை அல்ல. வாங்கும்/விற்கும் குறிப்புகள் அல்லது லாப உத்தரவாதம் இல்லை.';

export const DEFAULT_VIRTUAL_BALANCE = 100000;
export const DEFAULT_DAILY_TRADE_LIMIT = 10;
export const DEFAULT_DAILY_LOSS_LIMIT = 5000;
export const REVENGE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
export const OVERTRADING_WINDOW_MS = 60 * 60 * 1000; // 1 hour
export const OVERTRADING_MAX_TRADES = 5;

export const MOOD_OPTIONS = [
  { id: 'Calm' as const, label: 'Calm', tamil: 'அமைதி', description: 'Measured and objective decision' },
  { id: 'Bayam' as const, label: 'Bayam', tamil: 'பயம்', description: 'Fear of missing out or losing' },
  { id: 'Avasaram' as const, label: 'Avasaram', tamil: 'அவசரம்', description: 'Rushed or impulsive urgency' },
];

export const BANDIT_ARMS = [
  {
    id: 'text_warning' as const,
    label: 'Text Warning',
    tamilLabel: 'உரை எச்சரிக்கை',
    description: 'Clear structured risk breakdown before order execution',
  },
  {
    id: 'tamil_voice_warning' as const,
    label: 'Tamil Voice',
    tamilLabel: 'தமிழ் குரல் எச்சரிக்கை',
    description: 'Spoken Tamil guardrail alert designed to interrupt impulse trades',
  },
  {
    id: 'wait_timer_60s' as const,
    label: '60s Wait Timer',
    tamilLabel: '60 வினாடி காத்திருப்பு',
    description: 'Mandatory cooling-off countdown before proceeding anyway',
  },
];

export interface StockUniverseItem {
  ticker: string;
  name: string;
  sector: string;
  exchange: 'NSE';
  basePrice: number;
  peRatio: number;
  marketCapCr: number;
  dividendYield: number;
  beta: number;
  dayHighFactor: number;
  dayLowFactor: number;
  fiftyTwoWeekHigh: number;
  fiftyTwoWeekLow: number;
  description: string;
}

export const NSE_STOCKS: StockUniverseItem[] = [
  {
    ticker: 'RELIANCE.NS',
    name: 'Reliance Industries Ltd.',
    sector: 'Energy & Conglomerate',
    exchange: 'NSE',
    basePrice: 1284.5,
    peRatio: 24.8,
    marketCapCr: 1738200,
    dividendYield: 0.42,
    beta: 1.04,
    dayHighFactor: 1.014,
    dayLowFactor: 0.989,
    fiftyTwoWeekHigh: 1608.8,
    fiftyTwoWeekLow: 1156.0,
    description: 'Diversified Indian conglomerate spanning refining, petrochemicals, telecom (Jio), and retail.',
  },
  {
    ticker: 'TCS.NS',
    name: 'Tata Consultancy Services',
    sector: 'IT Services',
    exchange: 'NSE',
    basePrice: 4128.75,
    peRatio: 30.6,
    marketCapCr: 1493500,
    dividendYield: 1.48,
    beta: 0.72,
    dayHighFactor: 1.011,
    dayLowFactor: 0.992,
    fiftyTwoWeekHigh: 4592.25,
    fiftyTwoWeekLow: 3591.5,
    description: 'Global IT services, consulting, and business solutions leader headquartered in Mumbai.',
  },
  {
    ticker: 'INFY.NS',
    name: 'Infosys Limited',
    sector: 'IT Services',
    exchange: 'NSE',
    basePrice: 1896.4,
    peRatio: 27.9,
    marketCapCr: 786400,
    dividendYield: 2.15,
    beta: 0.85,
    dayHighFactor: 1.016,
    dayLowFactor: 0.986,
    fiftyTwoWeekHigh: 2006.45,
    fiftyTwoWeekLow: 1358.35,
    description: 'Leading digital services and consulting enterprise serving global clients across 56 countries.',
  },
  {
    ticker: 'HDFCBANK.NS',
    name: 'HDFC Bank Limited',
    sector: 'Banking & Finance',
    exchange: 'NSE',
    basePrice: 1742.2,
    peRatio: 18.9,
    marketCapCr: 1328900,
    dividendYield: 1.12,
    beta: 1.11,
    dayHighFactor: 1.012,
    dayLowFactor: 0.991,
    fiftyTwoWeekHigh: 1880.0,
    fiftyTwoWeekLow: 1363.55,
    description: "India's largest private sector bank by assets, offering retail, wholesale, and treasury banking.",
  },
  {
    ticker: 'ICICIBANK.NS',
    name: 'ICICI Bank Limited',
    sector: 'Banking & Finance',
    exchange: 'NSE',
    basePrice: 1298.6,
    peRatio: 19.4,
    marketCapCr: 916200,
    dividendYield: 0.77,
    beta: 1.16,
    dayHighFactor: 1.015,
    dayLowFactor: 0.988,
    fiftyTwoWeekHigh: 1362.35,
    fiftyTwoWeekLow: 985.5,
    description: 'Major private sector banking and financial services institution with strong digital retail franchise.',
  },
  {
    ticker: 'ITC.NS',
    name: 'ITC Limited',
    sector: 'FMCG & Consumer',
    exchange: 'NSE',
    basePrice: 468.3,
    peRatio: 28.2,
    marketCapCr: 585600,
    dividendYield: 2.94,
    beta: 0.61,
    dayHighFactor: 1.009,
    dayLowFactor: 0.993,
    fiftyTwoWeekHigh: 528.5,
    fiftyTwoWeekLow: 399.35,
    description: 'Multi-business Indian corporation across FMCG, hotels, paperboards, agribusiness, and packaging.',
  },
];
