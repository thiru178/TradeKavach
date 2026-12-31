import { GoogleGenAI } from '@google/genai';
import { EDUCATIONAL_DISCLAIMER_EN, EDUCATIONAL_DISCLAIMER_TA } from '../src/lib/constants';
import type { RetrievedChunk } from '../src/lib/rag';
import type {
  AnalysisClaimInput,
  BehaviourInsight,
  Language,
  TechnicalMetrics,
  VerificationLog,
} from '../src/lib/types';

function createClient(apiVersion?: 'v1beta') {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ai = createClient();
const audioAi = createClient('v1beta');

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Request timed out after ${ms}ms`)), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

/**
 * Bilingual AI Tutor backed by retrieved Stock Market Academy RAG chunks.
 */
export async function generateTutorAnswer(params: {
  question: string;
  language: Language;
  chunks: RetrievedChunk[];
  isBuySellTipRequest: boolean;
}): Promise<{ answer: string; aiPowered: boolean }> {
  const { question, language, chunks, isBuySellTipRequest } = params;
  const langLabel = language === 'ta' ? 'Tamil (தமிழ்)' : 'clear, beginner-friendly English';
  const disclaimer = language === 'ta' ? EDUCATIONAL_DISCLAIMER_TA : EDUCATIONAL_DISCLAIMER_EN;

  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }

  const contextBlock = chunks
    .map((c, idx) => `[Source ${idx + 1}: ${c.lessonTitle}]\n${c.text}`)
    .join('\n\n');

  const systemInstruction = `You are TradeKavach Tutor, an educational stock market instructor for Indian equity beginners (NSE/BSE).
STRICT RULES:
1. Respond strictly in ${langLabel}. Keep sentences clear, encouraging, and structured for beginners.
2. Answer strictly from an EDUCATIONAL perspective using the provided lesson excerpts below.
3. NEVER give buy/sell recommendations, price targets, multibagger picks, or profit guarantees.
4. If the learner asks whether to buy/sell a specific stock or for guaranteed returns, politely refuse the tip and explain the educational framework/risk concept they should study instead.
5. Reference the relevant Academy lesson topic naturally.
6. End with a one-line reminder: "${disclaimer}".`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: systemInstruction,
    input: `${isBuySellTipRequest ? '[NOTE: User asked for trading tip/advice — enforce educational refusal clearly.]\n\n' : ''}Retrieved Academy Context:\n${contextBlock}\n\nLearner Question:\n${question}`,
    generation_config: { thinking_level: 'low' },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Gemini returned an empty response for the tutor query.');
  }
  return { answer: text, aiPowered: true };
}

/**
 * Tamil TTS Voice Warning using Gemini 3.8 Flash Lite TTS (returns WAV base64).
 */
export async function generateTamilVoiceWav(text: string): Promise<{ audioBase64: string; mimeType: string }> {
  if (!audioAi) {
    throw new Error('GEMINI_API_KEY is not configured for Tamil TTS.');
  }

  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.8-flash-lite-tts',
    input: [
      {
        type: 'text',
        text,
        annotations: [
          {
            type: 'speech_metadata',
            style: 'Calm, caring, clear Tamil financial educator warning a student trader to pause and think',
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language: 'ta-IN',
          voice: 'Kore',
        },
      ],
    },
    store: false,
  });

  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error('TTS model did not return audio data.');
  }

  return {
    audioBase64: audio.data,
    mimeType: audio.mime_type ?? 'audio/wav',
  };
}

/**
 * Market Research Agent — gathers structured claims with source URLs and dates using Google Search grounding.
 */
export async function runMarketResearchAgent(params: {
  ticker: string;
  stockName: string;
  sector: string;
  metrics: TechnicalMetrics;
  fundamentals: { peRatio: number; marketCapCr: number; dividendYield: number; beta: number };
  asOfDate: string;
}): Promise<{
  summary: string;
  sources: Array<{ title: string; url: string; date: string }>;
  claims: AnalysisClaimInput[];
}> {
  const { ticker, stockName, sector, metrics, fundamentals, asOfDate } = params;

  const fallbackSources = [
    {
      title: `NSE India Quote — ${ticker.replace('.NS', '')}`,
      url: `https://www.nseindia.com/get-quotes/equity?symbol=${encodeURIComponent(ticker.replace('.NS', ''))}`,
      date: asOfDate,
    },
    {
      title: `Screener.in Fundamentals — ${stockName}`,
      url: `https://www.screener.in/company/${encodeURIComponent(ticker.replace('.NS', ''))}/`,
      date: asOfDate,
    },
    {
      title: `Yahoo Finance Study Feed — ${ticker}`,
      url: `https://finance.yahoo.com/quote/${encodeURIComponent(ticker)}`,
      date: asOfDate,
    },
  ];

  const baseClaims: AnalysisClaimInput[] = [
    {
      claimText: `${stockName} (${ticker}) last study close price is ₹${metrics.latestClose.toFixed(2)}.`,
      claimedMetric: 'latestClose',
      claimedValue: metrics.latestClose,
      sourceUrl: fallbackSources[0].url,
      sourceDate: asOfDate,
    },
    {
      claimText: `20-day Simple Moving Average (SMA-20) stands at ₹${metrics.sma20.toFixed(2)}.`,
      claimedMetric: 'sma20',
      claimedValue: metrics.sma20,
      sourceUrl: fallbackSources[2].url,
      sourceDate: asOfDate,
    },
    {
      claimText: `P/E valuation ratio is approximately ${fundamentals.peRatio.toFixed(1)}x earnings.`,
      claimedMetric: 'peRatio',
      claimedValue: fundamentals.peRatio,
      sourceUrl: fallbackSources[1].url,
      sourceDate: asOfDate,
    },
    {
      claimText: `Annualized historical volatility is ${metrics.annualizedVolatilityPct.toFixed(2)}% (95% 1-day VaR: ${metrics.var95DailyPct.toFixed(2)}%).`,
      claimedMetric: 'annualizedVolatilityPct',
      claimedValue: metrics.annualizedVolatilityPct,
      sourceUrl: fallbackSources[2].url,
      sourceDate: asOfDate,
    },
    {
      claimText: `Dividend yield is reported near ${fundamentals.dividendYield.toFixed(2)}%.`,
      claimedMetric: 'dividendYield',
      claimedValue: fundamentals.dividendYield,
      sourceUrl: fallbackSources[1].url,
      sourceDate: asOfDate,
    },
    // Include one deliberately unsourced claim to transparently demonstrate the Verification Agent guardrail
    {
      claimText: `Consensus analyst target headline circulating on social media estimates ₹${(metrics.latestClose * 1.28).toFixed(0)} without citation.`,
      claimedMetric: 'socialTargetPrice',
      claimedValue: Number((metrics.latestClose * 1.28).toFixed(0)),
      sourceUrl: null,
      sourceDate: null,
    },
  ];

  if (!ai) {
    return {
      summary: `${stockName} operates in the ${sector} sector on the NSE. Current study trend is ${metrics.trend} with RSI-14 at ${metrics.rsi14} and annualized volatility of ${metrics.annualizedVolatilityPct}%.`,
      sources: fallbackSources,
      claims: baseClaims,
    };
  }

  try {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are the Market Research Agent for an educational Indian stock study tool. Write a concise 3-sentence factual business and market context summary for the requested NSE stock. Strictly NO buy/sell tips, NO target prices, NO profit predictions.',
        input: `Summarize ${stockName} (${ticker}) in the ${sector} sector using plain neutral language for beginners.`,
        tools: [{ type: 'google_search' }],
        generation_config: { thinking_level: 'low' },
        store: false,
      }),
      6000
    );

    const webSources: Array<{ title: string; url: string; date: string }> = [];
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url && !webSources.some((s) => s.url === ann.url)) {
                webSources.push({
                  title: ann.title || ann.url,
                  url: ann.url,
                  date: asOfDate,
                });
              }
            }
          }
        }
      }
    }

    const summary =
      interaction.output_text?.trim() ||
      `${stockName} operates in the ${sector} sector on the NSE. Current study trend is ${metrics.trend} with RSI-14 at ${metrics.rsi14}.`;

    return {
      summary,
      sources: webSources.length > 0 ? [...webSources.slice(0, 3), fallbackSources[0]] : fallbackSources,
      claims: baseClaims,
    };
  } catch {
    return {
      summary: `${stockName} operates in the ${sector} sector on the NSE. Current study trend is ${metrics.trend} with RSI-14 at ${metrics.rsi14} and annualized volatility of ${metrics.annualizedVolatilityPct}%.`,
      sources: fallbackSources,
      claims: baseClaims,
    };
  }
}

/**
 * AI Coach Agent — synthesizes analysis, verification counts, risk score, and trader behaviour into Tamil or English.
 */
export async function runAICoachAgent(params: {
  ticker: string;
  stockName: string;
  language: Language;
  metrics: TechnicalMetrics;
  riskScore: number;
  riskLabel: string;
  possibleLossInrFor10k: number;
  verifications: VerificationLog[];
  behaviour: BehaviourInsight;
}): Promise<{ coachReport: string; aiPowered: boolean }> {
  const {
    ticker,
    stockName,
    language,
    metrics,
    riskScore,
    riskLabel,
    possibleLossInrFor10k,
    verifications,
    behaviour,
  } = params;

  const verifiedCount = verifications.filter((v) => v.verdict === 'Verified').length;
  const unverifiedCount = verifications.filter((v) => v.verdict === 'Unverified').length;
  const conflictingCount = verifications.filter((v) => v.verdict === 'Conflicting').length;

  const disclaimer = language === 'ta' ? EDUCATIONAL_DISCLAIMER_TA : EDUCATIONAL_DISCLAIMER_EN;
  const targetLang = language === 'ta' ? 'Tamil (தமிழ்)' : 'simple beginner-friendly English';

  const deterministicCoach =
    language === 'ta'
      ? `${stockName} (${ticker}) ஆய்வு சுருக்கம்: தற்போதைய தொழில்நுட்ப போக்கு "${metrics.trend}" நிலையில் உள்ளது (RSI-14: ${metrics.rsi14}, வருடாந்திர ஏற்ற இறக்கம்: ${metrics.annualizedVolatilityPct}%). இந்த பங்கின் இடர் மதிப்பெண் ${riskScore}/100 (${riskLabel}). ₹10,000 மதிப்புள்ள கற்றல் முதலீட்டில் 95% நம்பிக்கை அடிப்படையில் ஒரு நாளில் ₹${possibleLossInrFor10k} வரை ஏற்ற இறக்கம் இருக்கலாம். சரிபார்ப்பு முடிவு: ${verifiedCount} Verified, ${unverifiedCount} Unverified, ${conflictingCount} Conflicting. உங்கள் சமீபத்திய மனநிலை "${behaviour.dominantMood}" என்பதால் அவசர முடிவுகளைத் தவிர்க்கவும். ${disclaimer}`
      : `${stockName} (${ticker}) educational synthesis: Technical trend reads ${metrics.trend} (RSI-14 at ${metrics.rsi14}, annualized volatility ${metrics.annualizedVolatilityPct}%). Composite Risk Score is ${riskScore}/100 (${riskLabel}). On a ₹10,000 study position, 1-day 95% Value at Risk estimates roughly ₹${possibleLossInrFor10k} potential swing. Self-verification checked ${verifications.length} claims: ${verifiedCount} Verified, ${unverifiedCount} Unverified, ${conflictingCount} Conflicting. Your recent dominant mood is ${behaviour.dominantMood} — review risk limits before entering any paper trade. ${disclaimer}`;

  if (!ai) {
    return { coachReport: deterministicCoach, aiPowered: false };
  }

  try {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: 'gemini-helium',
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
          behaviour,
        }),
        generation_config: { thinking_level: 'low' },
        store: false,
      }),
      6000
    );

    const text = interaction.output_text?.trim();
    if (!text) return { coachReport: deterministicCoach, aiPowered: false };
    return { coachReport: text, aiPowered: true };
  } catch {
    return { coachReport: deterministicCoach, aiPowered: false };
  }
}
