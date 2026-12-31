import { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { BANDIT_ARMS } from '../lib/constants';
import type { BanditSimulationResult } from '../lib/riskEngine';
import type { VerificationBenchmarkReport } from '../lib/verifier';

interface EvalResponse {
  verification: VerificationBenchmarkReport;
  banditSimulation: BanditSimulationResult;
  learningImprovement: {
    lessonsCompleted: number;
    avgBeforeScore: number;
    avgAfterScore: number;
    avgGain: number;
    details: Array<{
      lessonId: string;
      lessonTitle: string;
      beforeScore: number;
      afterScore: number;
      gain: number;
    }>;
  };
}

export function EvaluationView() {
  const [data, setData] = useState<EvalResponse | null>(null);
  const [rounds, setRounds] = useState(240);
  const [loading, setLoading] = useState(true);

  async function runSuite(r = rounds) {
    setLoading(true);
    try {
      const res = await fetch(`/api/evaluation?rounds=${r}`);
      const json = (await res.json()) as EvalResponse;
      setData(json);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    runSuite(rounds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading && !data) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
        Running evaluation benchmarks...
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Evaluation & Verification Suite</h2>
          <p className="text-xs text-slate-500">
            Reproducible accuracy benchmark (20 claims), Multi-Armed Bandit convergence simulation, and quiz gain audit.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={rounds}
            onChange={(e) => {
              const next = Number(e.target.value);
              setRounds(next);
              runSuite(next);
            }}
            aria-label="Simulation rounds"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700"
          >
            <option value={120}>120 Rounds</option>
            <option value={240}>240 Rounds</option>
            <option value={480}>480 Rounds</option>
          </select>
          <button
            type="button"
            onClick={() => runSuite(rounds)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Re-run Suite
          </button>
        </div>
      </div>

      {/* Top 3 KPI summary cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Verification Engine Accuracy</div>
          <div className="font-mono mt-1.5 text-2xl font-semibold tabular-nums text-emerald-700">
            {data.verification.accuracyPct.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Precision {data.verification.precisionPct}% · Recall {data.verification.recallPct}% ·{' '}
            {data.verification.exactLabelMatches}/{data.verification.totalCases} exact
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Bandit Convergence Result</div>
          <div className="mt-1.5 text-xl font-semibold text-slate-900">
            {BANDIT_ARMS.find((a) => a.id === data.banditSimulation.convergedArm)?.label ??
              data.banditSimulation.convergedArm}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>
              {data.banditSimulation.convergedCorrectly ? 'Matched optimal arm' : 'Still exploring'} in{' '}
              {data.banditSimulation.rounds} rounds
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Learning Improvement Report</div>
          <div className="font-mono mt-1.5 text-2xl font-semibold tabular-nums text-[#0F766E]">
            +{data.learningImprovement.avgGain.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Avg {data.learningImprovement.avgBeforeScore}% pre → {data.learningImprovement.avgAfterScore}% post
          </div>
        </div>
      </div>

      {/* Bandit Convergence Line Chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="pb-3">
          <h3 className="text-sm font-semibold text-slate-900">Warning Cancel Rate Convergence (UCB1 Simulator)</h3>
          <p className="text-xs text-slate-500">
            Simulated user response rates: Tamil Voice (72% true cancel rate), 60s Wait Timer (51%), Text Warning (34%).
          </p>
        </div>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.banditSimulation.history} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
              <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="step"
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={{ stroke: '#E2E8F0' }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `${v}%`}
              />
              <Tooltip contentStyle={{ borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line
                type="monotone"
                dataKey="tamil_voice_warning"
                name="Tamil Voice (%)"
                stroke="#0F766E"
                strokeWidth={2.2}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="wait_timer_60s"
                name="60s Wait Timer (%)"
                stroke="#D97706"
                strokeWidth={1.8}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="text_warning"
                name="Text Warning (%)"
                stroke="#64748B"
                strokeWidth={1.6}
                strokeDasharray="4 3"
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* 20-Claim Verification Benchmark Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Self-Verification Benchmark Dataset (20 Claims)</h3>
            <p className="text-xs text-slate-500">
              10 known-correct sourced claims vs 10 wrong, missing-source, or missing-date claims
            </p>
          </div>
          <span className="font-mono text-xs font-semibold tabular-nums text-emerald-700">
            TP: {data.verification.truePositives} · TN: {data.verification.trueNegatives} · FP: {data.verification.falsePositives} · FN: {data.verification.falseNegatives}
          </span>
        </div>

        <div className="max-h-[360px] overflow-y-auto overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-medium">Ticker</th>
                <th className="py-2 pr-3 font-medium">Claim</th>
                <th className="py-2 pr-3 font-medium">Expected</th>
                <th className="py-2 pr-3 font-medium">Actual</th>
                <th className="py-2 text-right font-medium">Check</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.verification.details.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="font-mono py-2 pr-3 text-slate-700 whitespace-nowrap">
                    {row.ticker.replace('.NS', '')}
                  </td>
                  <td className="py-2 pr-3 text-slate-900">{row.claimText}</td>
                  <td className="py-2 pr-3 text-slate-600 whitespace-nowrap">{row.expected}</td>
                  <td
                    className={`py-2 pr-3 font-semibold whitespace-nowrap ${
                      row.actual === 'Verified'
                        ? 'text-emerald-700'
                        : row.actual === 'Unverified'
                          ? 'text-amber-700'
                          : 'text-red-700'
                    }`}
                  >
                    {row.actual}
                  </td>
                  <td className={`py-2 text-right font-semibold ${row.passed ? 'text-emerald-700' : 'text-red-700'}`}>
                    {row.passed ? 'Pass' : 'Fail'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
