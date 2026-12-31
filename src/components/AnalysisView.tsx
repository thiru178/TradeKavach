import { useEffect, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { AlertCircle, CheckCircle2, ExternalLink, Play, ShieldAlert } from 'lucide-react';
import { NSE_STOCKS } from '../lib/constants';
import { formatINR } from '../lib/marketData';
import type { AnalysisReport, Language } from '../lib/types';

interface AnalysisViewProps {
  initialTicker?: string | null;
  onOpenLesson: (lessonId: string) => void;
}

const AGENT_PIPELINE_NAMES = [
  'Stock Analysis Agent',
  'Market Research Agent',
  'Behaviour Analysis Agent',
  'Verification Agent',
  'Risk Assessment Agent',
  'AI Coach Agent',
];

export function AnalysisView({ initialTicker, onOpenLesson }: AnalysisViewProps) {
  const [ticker, setTicker] = useState(initialTicker || 'RELIANCE.NS');
  const [language, setLanguage] = useState<Language>('en');
  const [running, setRunning] = useState(false);
  const [activeAgentIdx, setActiveAgentIdx] = useState<number>(-1);
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialTicker) {
      setTicker(initialTicker);
      runAnalysis(initialTicker, language);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTicker]);

  async function runAnalysis(targetTicker = ticker, lang = language) {
    const clean = targetTicker.trim().toUpperCase();
    if (!clean) return;
    setError(null);
    setRunning(true);
    setActiveAgentIdx(0);

    const stepTimer = window.setInterval(() => {
      setActiveAgentIdx((prev) => (prev < AGENT_PIPELINE_NAMES.length - 1 ? prev + 1 : prev));
    }, 320);

    try {
      const res = await fetch(`/api/analyze/${encodeURIComponent(clean)}?lang=${lang}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Analysis failed.');
        return;
      }
      setReport(data as AnalysisReport);
      setActiveAgentIdx(AGENT_PIPELINE_NAMES.length);
    } catch {
      setError('Network error while executing multi-agent analysis.');
    } finally {
      window.clearInterval(stepTimer);
      setRunning(false);
    }
  }

  const gaugeColor =
    !report ? '#0F766E' : report.riskScore < 35 ? '#15803D' : report.riskScore < 65 ? '#B45309' : '#B91C1C';
  const gaugeData = report
    ? [
        { name: 'Risk', value: report.riskScore },
        { name: 'Remaining', value: Math.max(0, 100 - report.riskScore) },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Control header */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              6-Agent Stock Analysis & Self-Verification Engine
            </h2>
            <p className="text-xs text-slate-500">
              Runs Stock Analysis, Market Research, Behaviour Audit, Numeric Self-Verification, Risk Assessment, and AI Coach sequentially.
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {NSE_STOCKS.map((s) => (
                <button
                  key={s.ticker}
                  type="button"
                  onClick={() => setTicker(s.ticker)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    ticker === s.ticker
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {s.ticker.replace('.NS', '')}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAnalysis();
            }}
            className="flex flex-wrap items-center gap-2.5"
          >
            <input
              type="text"
              value={ticker}
              onChange={(e) => setTicker(e.target.value.toUpperCase())}
              placeholder="e.g. RELIANCE.NS"
              aria-label="Stock ticker for multi-agent analysis"
              className="font-mono w-36 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0F766E] focus:outline-none"
            />
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${
                  language === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('ta')}
                className={`font-tamil rounded-md px-2.5 py-1.5 text-xs font-medium ${
                  language === 'ta' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                தமிழ்
              </button>
            </div>
            <button
              type="submit"
              disabled={running || !ticker.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#115E59] disabled:opacity-60 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              {running ? 'Running Pipeline...' : 'Run Analysis'}
            </button>
          </form>
        </div>

        {/* Live 6-agent pipeline strip */}
        <div className="mt-5 grid grid-cols-2 gap-2 border-t border-slate-200 pt-4 sm:grid-cols-3 lg:grid-cols-6">
          {AGENT_PIPELINE_NAMES.map((name, idx) => {
            const done = !running && report && idx < report.agentSteps.length;
            const current = running && idx === activeAgentIdx;
            const passed = running && idx < activeAgentIdx;
            return (
              <div
                key={name}
                className={`rounded-lg border px-3 py-2.5 text-xs transition-colors ${
                  done || passed
                    ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                    : current
                      ? 'border-[#0F766E] bg-[#0F766E]/5 text-[#0F766E]'
                      : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                <div className="font-semibold">
                  {idx + 1}. {name.replace(' Agent', '')}
                </div>
                <div className="mt-0.5 text-[11px] opacity-80">
                  {done || passed ? 'Completed' : current ? 'Running...' : 'Ready'}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{error}</div>
      )}

      {!report && !running ? (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <h3 className="text-base font-semibold text-slate-900">Ready to run multi-agent verification</h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
            Select any NSE stock above and click <strong>Run Analysis</strong> to compute moving averages, inspect verified vs unverified claims with clickable sources, measure composite risk, and generate a Tamil or English coaching summary.
          </p>
          <button
            type="button"
            onClick={() => runAnalysis('RELIANCE.NS', language)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59]"
          >
            <Play className="h-3.5 w-3.5" />
            Analyze RELIANCE.NS
          </button>
        </section>
      ) : null}

      {report && (
        <>
          {/* Top split: Risk Score Gauge + AI Coach Report */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Risk Score Gauge */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
              <div className="text-xs font-semibold text-slate-500">Risk Assessment Score</div>
              <div className="relative mt-2 h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={gaugeData}
                      startAngle={180}
                      endAngle={0}
                      cx="50%"
                      cy="78%"
                      innerRadius={62}
                      outerRadius={84}
                      paddingAngle={0}
                      dataKey="value"
                      isAnimationActive={false}
                    >
                      <Cell fill={gaugeColor} />
                      <Cell fill="#E2E8F0" />
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-x-0 bottom-5 text-center">
                  <div className="font-mono text-3xl font-semibold tabular-nums text-slate-900">
                    {report.riskScore}
                    <span className="text-sm font-normal text-slate-400">/100</span>
                  </div>
                  <div className="mt-0.5 text-xs font-semibold" style={{ color: gaugeColor }}>
                    {report.riskLabel} Risk
                  </div>
                </div>
              </div>
              <div className="space-y-2 border-t border-slate-200 pt-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Est. 1-Day 95% VaR (per ₹10,000)</span>
                  <span className="font-mono font-semibold tabular-nums text-red-700">
                    -{formatINR(report.possibleLossInrFor10k)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Annualized Volatility</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {report.metrics.annualizedVolatilityPct.toFixed(2)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Trend · RSI-14</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {report.metrics.trend} · {report.metrics.rsi14}
                  </span>
                </div>
              </div>
            </section>

            {/* AI Coach Report + Research Summary */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {report.stockName} ({report.ticker}) — AI Coach Report
                  </h3>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {report.verificationCounts.verified} Verified · {report.verificationCounts.unverified} Unverified ·{' '}
                    {report.verificationCounts.conflicting} Conflicting
                  </div>
                </div>
                <span className="text-xs text-slate-500">
                  {report.language === 'ta' ? 'தமிழ்' : 'English'}
                </span>
              </div>

              <p
                className={`mt-4 text-sm leading-relaxed text-slate-800 ${
                  report.language === 'ta' ? 'font-tamil text-[15px]' : ''
                }`}
              >
                {report.coachReport}
              </p>

              <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
                <div>
                  <h4 className="text-xs font-semibold text-slate-900">Market Research Context</h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{report.researchSummary}</p>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-900">Behavioural Check</h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{report.behaviourInsight.summary}</p>
                </div>
              </div>

              {/* Suggested Lessons */}
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-200 pt-3">
                {report.suggestedLessons.map((lesson) => (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => onOpenLesson(lesson.id)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs transition-colors hover:border-[#0F766E] hover:bg-white"
                  >
                    <div className="font-semibold text-slate-900">Study: {lesson.title}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500">{lesson.reason}</div>
                  </button>
                ))}
              </div>
            </section>
          </div>

          {/* Self-Verification Table */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Self-Verification Log</h3>
                <p className="text-xs text-slate-500">
                  Strict rule: No claim is marked Verified without a numeric match, valid source URL, and valid date.
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-medium">
                <span className="text-emerald-700">{report.verificationCounts.verified} Verified</span>
                <span className="text-amber-700">{report.verificationCounts.unverified} Unverified</span>
                <span className="text-red-700">{report.verificationCounts.conflicting} Conflicting</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Claim</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 text-right font-medium">Claimed / Ref</th>
                    <th className="py-2 font-medium">Source & Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.verifications.map((v) => (
                    <tr key={v.id} className="align-top hover:bg-slate-50">
                      <td className="py-3 pr-4">
                        <div className="font-medium text-slate-900">{v.claimText}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">{v.reason}</div>
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            v.verdict === 'Verified'
                              ? 'text-emerald-700'
                              : v.verdict === 'Unverified'
                                ? 'text-amber-700'
                                : 'text-red-700'
                          }`}
                        >
                          {v.verdict === 'Verified' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : v.verdict === 'Unverified' ? (
                            <AlertCircle className="h-3.5 w-3.5" />
                          ) : (
                            <ShieldAlert className="h-3.5 w-3.5" />
                          )}
                          {v.verdict}
                        </span>
                      </td>
                      <td className="font-mono py-3 pr-4 text-right tabular-nums text-slate-700 whitespace-nowrap">
                        {v.claimedValue ?? '—'} / {v.referenceValue ?? '—'}
                      </td>
                      <td className="py-3 whitespace-nowrap">
                        {v.sourceUrl && v.sourceDate ? (
                          <a
                            href={v.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#0F766E] hover:underline"
                          >
                            <span>{new URL(v.sourceUrl).hostname.replace('www.', '')}</span>
                            <ExternalLink className="h-3 w-3" />
                            <span className="text-slate-400">· {v.sourceDate}</span>
                          </a>
                        ) : (
                          <span className="text-slate-400">Missing source / date</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Grounded Sources */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900">Reference Sources</h3>
            <div className="mt-2.5 flex flex-wrap gap-3">
              {report.sources.map((src, i) => (
                <a
                  key={i}
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 transition-colors hover:border-[#0F766E] hover:text-[#0F766E]"
                >
                  <span className="max-w-[220px] truncate">{src.title}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
