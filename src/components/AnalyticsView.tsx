import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { formatINR } from '../lib/marketData';
import type { AnalyticsPayload } from '../lib/types';

export function AnalyticsView() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  async function loadAnalytics() {
    setLoading(true);
    try {
      const res = await fetch('/api/analytics');
      const json = (await res.json()) as AnalyticsPayload;
      setData(json);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAnalytics();
  }, []);

  async function handleExportPdf() {
    setExporting(true);
    setExportMsg(null);
    try {
      const res = await fetch('/api/analytics/export-pdf');
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'PDF export failed.' }));
        setExportMsg({ type: 'error', text: err.error || 'Could not generate PDF report.' });
        return;
      }
      const engine = res.headers.get('X-PDF-Engine') || 'pdf';
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TradeKavach-Analytics-Report-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExportMsg({
        type: 'success',
        text: `PDF report downloaded (${engine === 'reportlab' ? 'ReportLab' : 'Vector PDF'} engine) with Mood vs P&L chart, Warning Impact summary, and Quiz improvements.`,
      });
    } catch {
      setExportMsg({ type: 'error', text: 'Network error while exporting PDF.' });
    } finally {
      setExporting(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
        Loading smart analytics...
      </div>
    );
  }

  const banditChartData = data.banditStats.map((b) => ({
    name: b.label,
    cancelRate: Number((b.cancelRate * 100).toFixed(1)),
    pulls: b.pulls,
    rewards: b.rewards,
    recommended: b.isRecommended,
  }));

  return (
    <div className="space-y-6">
      {/* Header with PDF Export button */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Smart Analytics & Warning Impact</h2>
          <p className="text-xs text-slate-500">
            Mood-P&L correlation, Multi-Armed Bandit warning effectiveness, and Stock Market Academy learning gains.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportPdf}
          disabled={exporting}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#115E59] disabled:opacity-60 whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          {exporting ? 'Generating PDF...' : 'Export PDF Report'}
        </button>
      </div>

      {exportMsg && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs ${
            exportMsg.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          {exportMsg.text}
        </div>
      )}

      {/* Warning Impact Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Warnings Followed</div>
          <div className="font-mono mt-1.5 text-2xl font-semibold tabular-nums text-slate-900">
            {data.warningImpact.followed}
            <span className="text-sm font-normal text-slate-400"> / {data.warningImpact.totalWarnings}</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {(data.warningImpact.followRate * 100).toFixed(0)}% cancel rate · {data.warningImpact.blocked} blocked
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Estimated Loss Saved</div>
          <div className="font-mono mt-1.5 text-2xl font-semibold tabular-nums text-emerald-700">
            {formatINR(data.warningImpact.estimatedLossSaved)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Exposure avoided {formatINR(data.warningImpact.estimatedExposureAvoided)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Current Risk Score</div>
          <div className="font-mono mt-1.5 text-2xl font-semibold tabular-nums text-slate-900">
            {data.summary.riskScore}
            <span className="text-sm font-normal text-slate-400"> / 100</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Realized P&L {formatINR(data.summary.totalRealizedPnl, true)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Avg Quiz Improvement</div>
          <div className="font-mono mt-1.5 text-2xl font-semibold tabular-nums text-[#0F766E]">
            {data.summary.avgQuizGain >= 0 ? '+' : ''}
            {data.summary.avgQuizGain.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {data.quizProgress.length} modules completed
          </div>
        </div>
      </div>

      {/* Charts grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Chart 1: Mood vs P&L */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="pb-3">
            <h3 className="text-sm font-semibold text-slate-900">Mood vs Average Realized P&L</h3>
            <p className="text-xs text-slate-500">Compares Calm, Bayam (Fear), and Avasaram (Urgency) outcomes</p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.moodStats} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="mood" tick={{ fontSize: 12, fill: '#475569' }} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `₹${v}`} />
                <ReferenceLine y={0} stroke="#94A3B8" />
                <Tooltip
                  formatter={(v: unknown) => [typeof v === 'number' ? formatINR(v, true) : String(v ?? ''), 'Avg P&L']}
                  contentStyle={{ borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }}
                />
                <Bar dataKey="avgPnl" radius={[5, 5, 0, 0]} maxBarSize={56} isAnimationActive={false}>
                  {data.moodStats.map((entry) => (
                    <Cell key={entry.mood} fill={entry.avgPnl >= 0 ? '#15803D' : '#B91C1C'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Chart 2: Warning Type Effectiveness (Bandit) */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="pb-3">
            <h3 className="text-sm font-semibold text-slate-900">Warning Type Effectiveness (Bandit UCB1)</h3>
            <p className="text-xs text-slate-500">Order cancel rate (%) per personalized warning style</p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={banditChartData} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${v}%`} />
                <Tooltip
                  formatter={(v: unknown) => [`${v}%`, 'Cancel Rate']}
                  contentStyle={{ borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }}
                />
                <Bar dataKey="cancelRate" radius={[5, 5, 0, 0]} maxBarSize={56} isAnimationActive={false}>
                  {banditChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.recommended ? '#0F766E' : '#64748B'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Quiz Before vs After comparison */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="pb-3">
          <h3 className="text-sm font-semibold text-slate-900">Quiz Score: Before vs After Comparison</h3>
          <p className="text-xs text-slate-500">Measures conceptual improvement across Stock Market Academy modules</p>
        </div>
        {data.quizProgress.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Complete a Pre-Test and Post-Test in the Academy to see your learning curve here.
          </div>
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.quizProgress} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="shortTitle" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${v}%`} />
                <Tooltip contentStyle={{ borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="beforeScore" name="Pre-Test (%)" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false} />
                <Bar dataKey="afterScore" name="Post-Test (%)" fill="#0F766E" radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Bandit Arm Table + Recent Warnings */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h3 className="text-sm font-semibold text-slate-900">Bandit Arm Statistics</h3>
          <p className="mt-0.5 text-xs text-slate-500">UCB1 tracks pulls (shown) and rewards (order cancelled)</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 font-medium">Warning Style</th>
                  <th className="py-2 text-right font-medium">Shown</th>
                  <th className="py-2 text-right font-medium">Followed</th>
                  <th className="py-2 text-right font-medium">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.banditStats.map((b) => (
                  <tr key={b.armName}>
                    <td className="py-2.5">
                      <div className="font-medium text-slate-900">
                        {b.label}
                        {b.isRecommended ? ' · Best' : ''}
                      </div>
                      <div className="font-tamil text-[11px] text-slate-500">{b.tamilLabel}</div>
                    </td>
                    <td className="font-mono py-2.5 text-right tabular-nums text-slate-700">{b.pulls}</td>
                    <td className="font-mono py-2.5 text-right tabular-nums text-slate-700">{b.rewards}</td>
                    <td className="font-mono py-2.5 text-right font-semibold tabular-nums text-[#0F766E]">
                      {(b.cancelRate * 100).toFixed(0)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <h3 className="text-sm font-semibold text-slate-900">Recent Guardrail Events</h3>
          <p className="mt-0.5 text-xs text-slate-500">Log of triggered warnings, actions, and estimated loss saved</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 font-medium">Ticker · Rule</th>
                  <th className="py-2 font-medium">Style</th>
                  <th className="py-2 font-medium">Outcome</th>
                  <th className="py-2 text-right font-medium">Est. Saved</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentWarnings.slice(0, 6).map((w) => (
                  <tr key={w.id}>
                    <td className="py-2.5">
                      <span className="font-mono font-medium text-slate-900">{w.ticker.replace('.NS', '')}</span>
                      <span className="text-slate-500"> · {w.ruleTriggered.replace('_', ' ')}</span>
                    </td>
                    <td className="py-2.5 text-slate-600">{w.warningStyle.replace(/_/g, ' ')}</td>
                    <td
                      className={`py-2.5 font-semibold ${
                        w.userAction === 'CANCELLED'
                          ? 'text-emerald-700'
                          : w.userAction === 'BLOCKED'
                            ? 'text-slate-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {w.userAction}
                    </td>
                    <td className="font-mono py-2.5 text-right tabular-nums text-emerald-700">
                      {w.estimatedSaved > 0 ? formatINR(w.estimatedSaved) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
