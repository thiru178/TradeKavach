import { useEffect, useState } from 'react';
import {
  Area,
  ComposedChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, Search, ShieldCheck } from 'lucide-react';
import { MOOD_OPTIONS, NSE_STOCKS } from '../lib/constants';
import { formatINR } from '../lib/marketData';
import type {
  GuardrailEvaluation,
  Holding,
  Mood,
  PaperTrade,
  StockQuote,
  TechnicalMetrics,
  TradeSide,
  UserProfile,
} from '../lib/types';
import { GuardrailModal } from './GuardrailModal';

interface TradeViewProps {
  user: UserProfile;
  holdings: Holding[];
  recentTrades: PaperTrade[];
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
  onStateUpdated: () => Promise<void>;
  onNavigateAnalysis: (ticker: string) => void;
}

export function TradeView({
  user,
  holdings,
  recentTrades,
  summary,
  onStateUpdated,
  onNavigateAnalysis,
}: TradeViewProps) {
  const [selectedTicker, setSelectedTicker] = useState('RELIANCE.NS');
  const [customTicker, setCustomTicker] = useState('');
  const [quote, setQuote] = useState<StockQuote | null>(null);
  const [metrics, setMetrics] = useState<TechnicalMetrics | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(true);
  const [showSma20, setShowSma20] = useState(true);
  const [showSma50, setShowSma50] = useState(false);

  const [side, setSide] = useState<TradeSide>('BUY');
  const [quantity, setQuantity] = useState<string>('5');
  const [mood, setMood] = useState<Mood>('Calm');
  const [submitting, setSubmitting] = useState(false);
  const [orderFeedback, setOrderFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [pendingEvaluation, setPendingEvaluation] = useState<GuardrailEvaluation | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingQuote(true);
    fetch(`/api/stocks/${encodeURIComponent(selectedTicker)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setQuote(data.quote);
        setMetrics(data.metrics);
      })
      .catch(() => {
        if (active) setOrderFeedback({ type: 'error', text: 'Failed to load stock chart data.' });
      })
      .finally(() => {
        if (active) setLoadingQuote(false);
      });
    return () => {
      active = false;
    };
  }, [selectedTicker]);

  const qtyNumber = Math.max(0, Math.floor(Number(quantity) || 0));
  const estOrderValue = quote ? qtyNumber * quote.price : 0;
  const ownedHolding = holdings.find((h) => h.ticker === selectedTicker);

  function handleLookupTicker(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = customTicker.trim().toUpperCase();
    if (!cleaned) return;
    const normalized = cleaned.endsWith('.NS') || cleaned.endsWith('.BO') ? cleaned : `${cleaned}.NS`;
    setSelectedTicker(normalized);
    setCustomTicker('');
  }

  async function handleSubmitOrder(e: React.FormEvent) {
    e.preventDefault();
    setOrderFeedback(null);
    if (qtyNumber <= 0) {
      setOrderFeedback({ type: 'error', text: 'Please enter a valid whole share quantity greater than 0.' });
      return;
    }

    setSubmitting(true);
    try {
      const previewRes = await fetch('/api/trades/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticker: selectedTicker, side, quantity: qtyNumber, mood }),
      });
      const previewData = await previewRes.json();
      if (!previewRes.ok) {
        setOrderFeedback({ type: 'error', text: previewData.error || 'Unable to validate order.' });
        return;
      }

      const evaluation = previewData.guardrail as GuardrailEvaluation;
      if (evaluation.triggered) {
        setPendingEvaluation(evaluation);
        setModalOpen(true);
        return;
      }

      await executeOrder({ warningTriggered: false });
    } catch {
      setOrderFeedback({ type: 'error', text: 'Network error while checking order guardrails.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function executeOrder(opts: {
    warningTriggered: boolean;
    warningRule?: GuardrailEvaluation['rule'];
    warningStyle?: GuardrailEvaluation['warningStyle'];
    messageEn?: string;
    messageTa?: string;
  }) {
    setSubmitting(true);
    try {
      const res = await fetch('/api/trades/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticker: selectedTicker,
          side,
          quantity: qtyNumber,
          mood,
          warningTriggered: opts.warningTriggered,
          warningRule: opts.warningRule,
          warningStyle: opts.warningStyle,
          messageEn: opts.messageEn,
          messageTa: opts.messageTa,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOrderFeedback({ type: 'error', text: data.error || 'Order could not be executed.' });
        setModalOpen(false);
        return;
      }
      setModalOpen(false);
      setPendingEvaluation(null);
      setOrderFeedback({
        type: 'success',
        text: `Paper ${side} filled: ${qtyNumber} ${selectedTicker} at ${formatINR(data.trade.price)} (Mood: ${mood}).`,
      });
      await onStateUpdated();
    } catch {
      setOrderFeedback({ type: 'error', text: 'Failed to execute paper order.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleWarningCancel() {
    if (!pendingEvaluation) {
      setModalOpen(false);
      return;
    }
    setSubmitting(true);
    try {
      await fetch('/api/warnings/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticker: selectedTicker,
          ruleTriggered: pendingEvaluation.rule ?? 'OVERTRADING',
          warningStyle: pendingEvaluation.warningStyle,
          messageEn: pendingEvaluation.messageEn,
          messageTa: pendingEvaluation.messageTa,
          estimatedExposure: pendingEvaluation.estimatedExposure,
          estimatedSaved: pendingEvaluation.estimatedLossAtRisk,
          blocked: pendingEvaluation.blocked,
        }),
      });
      setOrderFeedback({
        type: 'success',
        text: pendingEvaluation.blocked
          ? 'Order blocked by daily risk limit. Your capital limit is protected.'
          : 'Risky order cancelled. Your guardrail decision was recorded for Bandit personalization.',
      });
      await onStateUpdated();
    } finally {
      setModalOpen(false);
      setPendingEvaluation(null);
      setSubmitting(false);
    }
  }

  const chartData = quote?.candles.slice(-60) ?? [];

  return (
    <div className="space-y-6">
      {/* KPI strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Virtual Equity</div>
          <div className="font-mono mt-1.5 text-xl font-semibold tabular-nums text-slate-900">
            {formatINR(summary.equity)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Started ₹1,00,000.00 · {summary.totalTrades} trades
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Available Cash</div>
          <div className="font-mono mt-1.5 text-xl font-semibold tabular-nums text-slate-900">
            {formatINR(user.virtualBalance)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Holdings {formatINR(summary.holdingsValue)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Realized P&L</div>
          <div
            className={`font-mono mt-1.5 text-xl font-semibold tabular-nums ${
              summary.totalRealizedPnl >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatINR(summary.totalRealizedPnl, true)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Win rate {(summary.winRate * 100).toFixed(0)}% · Unrealized {formatINR(summary.totalUnrealizedPnl, true)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Daily Limits</div>
          <div className="font-mono mt-1.5 text-xl font-semibold tabular-nums text-slate-900">
            {user.dailyTradeLimit} · ₹{user.dailyLossLimit.toLocaleString('en-IN')}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E]" />
            <span>Max daily trades / loss</span>
          </div>
        </div>
      </div>

      {/* Main workspace split: Chart + Order Ticket */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Stock Selector + Price Chart */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {NSE_STOCKS.map((s) => (
                <button
                  key={s.ticker}
                  type="button"
                  onClick={() => setSelectedTicker(s.ticker)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    selectedTicker === s.ticker
                      ? 'bg-[#0F766E] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {s.ticker.replace('.NS', '')}
                </button>
              ))}
            </div>
            <form onSubmit={handleLookupTicker} className="flex items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={customTicker}
                  onChange={(e) => setCustomTicker(e.target.value)}
                  placeholder="Lookup NSE ticker"
                  aria-label="Lookup custom NSE ticker"
                  className="w-40 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F766E] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                Load
              </button>
            </form>
          </div>

          {loadingQuote || !quote ? (
            <div className="flex h-80 items-center justify-center text-sm text-slate-500">
              Loading market study data...
            </div>
          ) : (
            <>
              <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-500">
                    {quote.exchange} · {quote.sector} · As of {quote.asOfDate}
                  </div>
                  <h2 className="mt-0.5 text-lg font-semibold text-slate-900">
                    {quote.name} <span className="font-mono text-sm font-normal text-slate-500">({quote.ticker})</span>
                  </h2>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
                      {formatINR(quote.price)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-0.5 font-mono text-xs font-semibold tabular-nums ${
                        quote.change >= 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {quote.change >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                      {quote.change >= 0 ? '+' : ''}
                      {quote.change.toFixed(2)} ({quote.changePct >= 0 ? '+' : ''}
                      {quote.changePct.toFixed(2)}%)
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSma20((v) => !v)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      showSma20
                        ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    SMA-20
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSma50((v) => !v)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      showSma50
                        ? 'border-amber-600 bg-amber-50 text-amber-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    SMA-50
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateAnalysis(quote.ticker)}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    Run AI Analysis
                  </button>
                </div>
              </div>

              <div className="mt-4 h-[290px] w-full" data-testid="price-chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                    <defs>
                      <linearGradient id="priceAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0F766E" stopOpacity={0.14} />
                        <stop offset="95%" stopColor="#0F766E" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      tickLine={false}
                      axisLine={{ stroke: '#E2E8F0' }}
                      tickFormatter={(d: string) => d.slice(5)}
                      minTickGap={24}
                    />
                    <YAxis
                      domain={['auto', 'auto']}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      tickLine={false}
                      axisLine={false}
                      width={56}
                      tickFormatter={(v: number) => `₹${Math.round(v)}`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '8px',
                        fontSize: '12px',
                        boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                      }}
                      formatter={(val: unknown, name: unknown) => [
                        typeof val === 'number' ? formatINR(val) : String(val ?? ''),
                        name === 'close' ? 'Close' : name === 'sma20' ? 'SMA-20' : 'SMA-50',
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="close"
                      stroke="#0F766E"
                      strokeWidth={2}
                      fill="url(#priceAreaGrad)"
                      isAnimationActive={false}
                    />
                    {showSma20 && (
                      <Line
                        type="monotone"
                        dataKey="sma20"
                        stroke="#0284C7"
                        strokeWidth={1.5}
                        dot={false}
                        isAnimationActive={false}
                      />
                    )}
                    {showSma50 && (
                      <Line
                        type="monotone"
                        dataKey="sma50"
                        stroke="#D97706"
                        strokeWidth={1.5}
                        strokeDasharray="4 3"
                        dot={false}
                        isAnimationActive={false}
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              {/* Compact study fundamentals strip */}
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 sm:grid-cols-5">
                <div>
                  <div className="text-[11px] text-slate-500">Day Range</div>
                  <div className="font-mono mt-0.5 text-xs font-medium tabular-nums text-slate-900">
                    ₹{quote.dayLow.toFixed(0)} – ₹{quote.dayHigh.toFixed(0)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">P/E Ratio</div>
                  <div className="font-mono mt-0.5 text-xs font-medium tabular-nums text-slate-900">
                    {quote.peRatio.toFixed(1)}x
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Market Cap</div>
                  <div className="font-mono mt-0.5 text-xs font-medium tabular-nums text-slate-900">
                    ₹{Math.round(quote.marketCapCr).toLocaleString('en-IN')} Cr
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">RSI-14</div>
                  <div className="font-mono mt-0.5 text-xs font-medium tabular-nums text-slate-900">
                    {metrics?.rsi14 ?? '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Volatility (Ann.)</div>
                  <div className="font-mono mt-0.5 text-xs font-medium tabular-nums text-slate-900">
                    {metrics ? `${metrics.annualizedVolatilityPct.toFixed(1)}%` : '—'}
                  </div>
                </div>
              </div>
            </>
          )}
        </section>

        {/* Right: Order Ticket & Pre-Order Mood Check */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-base font-semibold text-slate-900">Paper Order Ticket</h2>
            <span className="text-xs text-slate-500">Virtual Study Money</span>
          </div>

          <form onSubmit={handleSubmitOrder} className="mt-4 space-y-5">
            {/* Segmented Buy / Sell */}
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setSide('BUY')}
                className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                  side === 'BUY' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Buy Paper
              </button>
              <button
                type="button"
                onClick={() => setSide('SELL')}
                className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                  side === 'SELL' ? 'bg-white text-red-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sell Paper
              </button>
            </div>

            {/* Pre-Order Mood Check */}
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                1. Pre-Order Mood Check
              </label>
              <p className="mt-0.5 text-xs text-slate-500">
                Log your emotional state before placing every order.
              </p>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {MOOD_OPTIONS.map((m) => {
                  const active = mood === m.id;
                  const activeStyle =
                    m.id === 'Calm'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                      : m.id === 'Bayam'
                        ? 'border-red-600 bg-red-50 text-red-900'
                        : 'border-amber-600 bg-amber-50 text-amber-900';
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMood(m.id)}
                      aria-pressed={active}
                      className={`rounded-lg border px-2 py-2.5 text-center transition-colors ${
                        active ? activeStyle : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold">{m.label}</div>
                      <div className="font-tamil mt-0.5 text-[11px] opacity-80">{m.tamil}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity */}
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="order-qty" className="text-xs font-semibold text-slate-700">
                  2. Quantity (Shares)
                </label>
                {ownedHolding && (
                  <span className="text-xs text-slate-500">Owned: {ownedHolding.quantity}</span>
                )}
              </div>
              <input
                id="order-qty"
                type="number"
                min={1}
                step={1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="font-mono mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-[#0F766E] focus:outline-none"
              />
              <div className="mt-2 flex gap-1.5">
                {[1, 5, 10, 20].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setQuantity(String(preset))}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Summary */}
            <div className="space-y-2 border-t border-slate-200 pt-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Study Price</span>
                <span className="font-mono tabular-nums text-slate-900">{quote ? formatINR(quote.price) : '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Estimated Value</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {formatINR(estOrderValue)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Cash Remaining After Buy</span>
                <span className="font-mono tabular-nums text-slate-700">
                  {side === 'BUY' ? formatINR(user.virtualBalance - estOrderValue) : formatINR(user.virtualBalance + estOrderValue)}
                </span>
              </div>
            </div>

            {orderFeedback && (
              <div
                className={`rounded-lg border px-3 py-2.5 text-xs leading-relaxed ${
                  orderFeedback.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-900'
                }`}
              >
                {orderFeedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !quote}
              className={`w-full rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60 ${
                side === 'BUY' ? 'bg-[#0F766E] hover:bg-[#115E59]' : 'bg-red-700 hover:bg-red-800'
              }`}
            >
              {submitting ? 'Checking Guardrails...' : `Review ${side === 'BUY' ? 'Buy' : 'Sell'} Order`}
            </button>

            <p className="text-[11px] leading-relaxed text-slate-500">
              Every order runs through Revenge Trade (10 min post-loss), Over-Trading (&gt;5/hr), and Daily Limit checks with personalized Bandit warnings.
            </p>
          </form>
        </section>
      </div>

      {/* Holdings & Recent Paper Trades */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-base font-semibold text-slate-900">Open Paper Holdings</h2>
            <span className="text-xs text-slate-500">{holdings.length} positions</span>
          </div>
          {holdings.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
              No open holdings yet. Place a virtual buy order above to practice position tracking.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 font-medium">Stock</th>
                    <th className="py-2 text-right font-medium">Qty</th>
                    <th className="py-2 text-right font-medium">Avg</th>
                    <th className="py-2 text-right font-medium">P&L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {holdings.map((h) => (
                    <tr key={h.ticker} className="hover:bg-slate-50">
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={() => setSelectedTicker(h.ticker)}
                          className="font-mono font-medium text-slate-900 hover:text-[#0F766E]"
                        >
                          {h.ticker.replace('.NS', '')}
                        </button>
                      </td>
                      <td className="font-mono py-2.5 text-right tabular-nums text-slate-700">{h.quantity}</td>
                      <td className="font-mono py-2.5 text-right tabular-nums text-slate-700">₹{h.avgPrice.toFixed(1)}</td>
                      <td
                        className={`font-mono py-2.5 text-right font-semibold tabular-nums ${
                          h.unrealizedPnl >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {formatINR(h.unrealizedPnl, true)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-7">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-base font-semibold text-slate-900">Recent Paper Trades</h2>
            <span className="text-xs text-slate-500">Latest {Math.min(recentTrades.length, 8)} executions</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 font-medium">Stock</th>
                  <th className="py-2 font-medium">Side</th>
                  <th className="py-2 font-medium">Mood</th>
                  <th className="py-2 text-right font-medium">Qty × Price</th>
                  <th className="py-2 text-right font-medium">Realized P&L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentTrades.slice(0, 8).map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="font-mono py-2.5 font-medium text-slate-900">{t.ticker.replace('.NS', '')}</td>
                    <td className={`py-2.5 font-medium ${t.side === 'BUY' ? 'text-emerald-700' : 'text-red-700'}`}>
                      {t.side}
                    </td>
                    <td className="py-2.5 text-slate-600">
                      {t.mood}
                      {t.warningTriggered ? ' · Warned' : ''}
                    </td>
                    <td className="font-mono py-2.5 text-right tabular-nums text-slate-700">
                      {t.quantity} × ₹{t.price.toFixed(1)}
                    </td>
                    <td
                      className={`font-mono py-2.5 text-right font-semibold tabular-nums ${
                        t.realizedPnl === 0
                          ? 'text-slate-400'
                          : t.realizedPnl > 0
                            ? 'text-emerald-700'
                            : 'text-red-700'
                      }`}
                    >
                      {t.realizedPnl === 0 ? '—' : formatINR(t.realizedPnl, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <GuardrailModal
        open={modalOpen}
        ticker={selectedTicker}
        side={side}
        quantity={qtyNumber}
        mood={mood}
        evaluation={pendingEvaluation}
        submitting={submitting}
        onCancel={handleWarningCancel}
        onProceed={() => {
          if (!pendingEvaluation) return;
          executeOrder({
            warningTriggered: true,
            warningRule: pendingEvaluation.rule,
            warningStyle: pendingEvaluation.warningStyle,
            messageEn: pendingEvaluation.messageEn,
            messageTa: pendingEvaluation.messageTa,
          });
        }}
      />
    </div>
  );
}
