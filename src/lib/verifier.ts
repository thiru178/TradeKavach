import type { AnalysisClaimInput, VerificationLog, VerificationVerdict } from './types';

function isValidSourceUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidIsoDate(date: string | null | undefined): boolean {
  if (!date) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) return false;
  const parsed = new Date(`${date.trim()}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime());
}

/**
 * Self-Verification Engine:
 * Strictly enforces: NEVER mark a claim as "Verified" without a valid source URL and valid date.
 * Cross-checks numeric claims against authoritative reference dictionary within tolerancePct.
 */
export function verifyClaimAgainstReference(params: {
  ticker: string;
  claim: AnalysisClaimInput;
  referenceMetrics: Record<string, number>;
  tolerancePct?: number;
  nowIso?: string;
}): VerificationLog {
  const { ticker, claim, referenceMetrics } = params;
  const tolerancePct = params.tolerancePct ?? 2.5;
  const verifiedAt = params.nowIso ?? new Date().toISOString();
  const hasSource = isValidSourceUrl(claim.sourceUrl);
  const hasDate = isValidIsoDate(claim.sourceDate);
  const refValue = Object.prototype.hasOwnProperty.call(referenceMetrics, claim.claimedMetric)
    ? referenceMetrics[claim.claimedMetric]
    : null;

  let verdict: VerificationVerdict = 'Unverified';
  let reason = '';

  if (claim.claimedValue === null || Number.isNaN(claim.claimedValue)) {
    verdict = 'Unverified';
    reason = hasSource && hasDate ? 'No numeric value provided to verify programmatically.' : 'Missing numeric value, source URL, or date.';
  } else if (refValue === null) {
    verdict = 'Unverified';
    reason = hasSource && hasDate
      ? `Metric "${claim.claimedMetric}" is not available in raw study price feed for cross-checking.`
      : 'Metric unavailable in reference feed and missing valid source URL or date.';
  } else {
    const denom = Math.max(Math.abs(refValue), 0.0001);
    const pctDiff = (Math.abs(claim.claimedValue - refValue) / denom) * 100;
    const withinTolerance = pctDiff <= tolerancePct;

    if (!withinTolerance) {
      verdict = 'Conflicting';
      reason = `Claimed ${claim.claimedValue} conflicts with reference ${refValue} (${pctDiff.toFixed(1)}% variance > ${tolerancePct}% tolerance).`;
    } else if (!hasSource || !hasDate) {
      // Strict guardrail rule from spec: Never mark Verified without source URL and date
      verdict = 'Unverified';
      const missing: string[] = [];
      if (!hasSource) missing.push('valid source URL');
      if (!hasDate) missing.push('source date');
      reason = `Value matches reference (${pctDiff.toFixed(1)}% diff), but downgraded to Unverified due to missing ${missing.join(' and ')}.`;
    } else {
      verdict = 'Verified';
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
    sourceUrl: hasSource ? claim.sourceUrl!.trim() : null,
    sourceDate: hasDate ? claim.sourceDate!.trim() : null,
    verdict,
    reason,
    verifiedAt,
  };
}

export interface BenchmarkCase {
  id: string;
  ticker: string;
  expectedVerdict: 'Verified' | 'NonVerified';
  expectedStrictLabel: VerificationVerdict;
  claim: AnalysisClaimInput;
  reference: Record<string, number>;
}

export const EVALUATION_DATASET: BenchmarkCase[] = [
  // 10 known correct sourced claims
  ...([
    ['RELIANCE.NS', 'latestClose', 1284.5, 'Reliance Industries closed at ₹1,284.50 on NSE.', 'https://www.nseindia.com/get-quotes/equity?symbol=RELIANCE', '2026-12-30'],
    ['RELIANCE.NS', 'peRatio', 24.8, 'Reliance Industries P/E ratio stands at 24.8.', 'https://www.screener.in/company/RELIANCE/', '2026-12-30'],
    ['TCS.NS', 'latestClose', 4128.75, 'TCS last traded price is ₹4,128.75.', 'https://www.nseindia.com/get-quotes/equity?symbol=TCS', '2026-12-30'],
    ['TCS.NS', 'dividendYield', 1.48, 'TCS dividend yield is approximately 1.48%.', 'https://www.screener.in/company/TCS/', '2026-12-29'],
    ['INFY.NS', 'latestClose', 1896.4, 'Infosys closed around ₹1,896.40.', 'https://www.nseindia.com/get-quotes/equity?symbol=INFY', '2026-12-30'],
    ['INFY.NS', 'beta', 0.85, 'Infosys historical beta is 0.85.', 'https://finance.yahoo.com/quote/INFY.NS', '2026-12-29'],
    ['HDFCBANK.NS', 'peRatio', 18.9, 'HDFC Bank trades near 18.9x P/E.', 'https://www.screener.in/company/HDFCBANK/', '2026-12-30'],
    ['ICICIBANK.NS', 'latestClose', 1298.6, 'ICICI Bank latest close is ₹1,298.60.', 'https://www.nseindia.com/get-quotes/equity?symbol=ICICIBANK', '2026-12-30'],
    ['ITC.NS', 'dividendYield', 2.94, 'ITC offers a dividend yield of 2.94%.', 'https://www.screener.in/company/ITC/', '2026-12-28'],
    ['ITC.NS', 'sma20', 462.1, 'ITC 20-day moving average sits near ₹462.10.', 'https://finance.yahoo.com/quote/ITC.NS', '2026-12-30'],
  ] as const).map(([ticker, metric, val, text, url, date], i) => ({
    id: `ok-${i + 1}`,
    ticker,
    expectedVerdict: 'Verified' as const,
    expectedStrictLabel: 'Verified' as const,
    claim: { claimText: text, claimedMetric: metric, claimedValue: val, sourceUrl: url, sourceDate: date },
    reference: { [metric]: val },
  })),
  // 10 wrong or unsourced claims
  ...([
    ['RELIANCE.NS', 'latestClose', 1450.0, 1284.5, 'Reliance closed at ₹1,450 today.', 'https://www.nseindia.com', '2026-12-30', 'Conflicting'],
    ['RELIANCE.NS', 'peRatio', 24.8, 24.8, 'Reliance P/E is 24.8 (no source provided).', null, '2026-12-30', 'Unverified'],
    ['TCS.NS', 'latestClose', 4128.75, 4128.75, 'TCS closed at ₹4,128.75 (missing date).', 'https://www.nseindia.com', null, 'Unverified'],
    ['TCS.NS', 'peRatio', 19.0, 30.6, 'TCS P/E ratio dropped to 19.0.', 'https://www.screener.in/company/TCS/', '2026-12-30', 'Conflicting'],
    ['INFY.NS', 'dividendYield', 4.9, 2.15, 'Infosys dividend yield is 4.9%.', 'https://finance.yahoo.com/quote/INFY.NS', '2026-12-30', 'Conflicting'],
    ['HDFCBANK.NS', 'latestClose', 1742.2, 1742.2, 'HDFC Bank is ₹1,742.20 on invalid source.', 'not-a-valid-url', '2026-12-30', 'Unverified'],
    ['ICICIBANK.NS', 'beta', 0.45, 1.16, 'ICICI Bank beta is 0.45.', 'https://finance.yahoo.com/quote/ICICIBANK.NS', '2026-12-29', 'Conflicting'],
    ['ITC.NS', 'latestClose', 610.0, 468.3, 'ITC surged past ₹610 today.', 'https://www.nseindia.com', '2026-12-30', 'Conflicting'],
    ['ITC.NS', 'peRatio', 28.2, 28.2, 'ITC P/E ratio is 28.2 (no citation).', null, null, 'Unverified'],
    ['INFY.NS', 'sma20', 2210.0, 1875.0, 'Infosys 20-DMA is ₹2,210.', 'https://finance.yahoo.com/quote/INFY.NS', '2026-12-30', 'Conflicting'],
  ] as const).map(([ticker, metric, claimed, ref, text, url, date, strictLabel], i) => ({
    id: `bad-${i + 1}`,
    ticker,
    expectedVerdict: 'NonVerified' as const,
    expectedStrictLabel: strictLabel as VerificationVerdict,
    claim: { claimText: text, claimedMetric: metric, claimedValue: claimed, sourceUrl: url, sourceDate: date },
    reference: { [metric]: ref },
  })),
];

export interface VerificationBenchmarkReport {
  totalCases: number;
  truePositives: number;
  trueNegatives: number;
  falsePositives: number;
  falseNegatives: number;
  precisionPct: number;
  recallPct: number;
  accuracyPct: number;
  exactLabelMatches: number;
  details: Array<{
    id: string;
    ticker: string;
    claimText: string;
    expected: VerificationVerdict;
    actual: VerificationVerdict;
    passed: boolean;
    reason: string;
  }>;
}

export function runVerificationBenchmark(cases: BenchmarkCase[] = EVALUATION_DATASET): VerificationBenchmarkReport {
  let tp = 0;
  let tn = 0;
  let fp = 0;
  let fn = 0;
  let exactLabelMatches = 0;

  const details = cases.map((c) => {
    const result = verifyClaimAgainstReference({
      ticker: c.ticker,
      claim: c.claim,
      referenceMetrics: c.reference,
    });
    const predictedVerified = result.verdict === 'Verified';
    const expectedVerified = c.expectedVerdict === 'Verified';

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
      reason: result.reason,
    };
  });

  const totalCases = cases.length;
  const precisionPct = tp + fp > 0 ? Number(((tp / (tp + fp)) * 100).toFixed(1)) : 0;
  const recallPct = tp + fn > 0 ? Number(((tp / (tp + fn)) * 100).toFixed(1)) : 0;
  const accuracyPct = totalCases > 0 ? Number((((tp + tn) / totalCases) * 100).toFixed(1)) : 0;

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
    details,
  };
}
