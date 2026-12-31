import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  LineChart as LineChartIcon,
  Menu,
  RotateCcw,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { EDUCATIONAL_DISCLAIMER_EN, EDUCATIONAL_DISCLAIMER_TA } from './lib/constants';
import { formatINR } from './lib/marketData';
import type { Holding, PaperTrade, UserProfile } from './lib/types';
import { TradeView } from './components/TradeView';
import { AcademyView } from './components/AcademyView';
import { AnalysisView } from './components/AnalysisView';
import { AnalyticsView } from './components/AnalyticsView';
import { EvaluationView } from './components/EvaluationView';

type ViewKey = 'trade' | 'academy' | 'analysis' | 'analytics' | 'evaluation';

interface AppBootstrap {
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
}

const NAV_ITEMS: Array<{ key: ViewKey; label: string; icon: typeof LineChartIcon }> = [
  { key: 'trade', label: 'Paper Trade', icon: LineChartIcon },
  { key: 'academy', label: 'Academy & Tutor', icon: BookOpen },
  { key: 'analysis', label: 'Stock Analysis', icon: Sparkles },
  { key: 'analytics', label: 'Analytics', icon: BarChart3 },
  { key: 'evaluation', label: 'Evaluation', icon: ClipboardCheck },
];

const VIEW_TITLES: Record<ViewKey, string> = {
  trade: 'Paper Trading & Risk Guardrails',
  academy: 'Stock Market Academy & Bilingual AI Tutor',
  analysis: 'Multi-Agent Analysis & Self-Verification',
  analytics: 'Smart Analytics & Warning Impact',
  evaluation: 'Evaluation Suite & Benchmarks',
};

export default function App() {
  const [activeView, setActiveView] = useState<ViewKey>('trade');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [state, setState] = useState<AppBootstrap | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [deepLinkTicker, setDeepLinkTicker] = useState<string | null>(null);
  const [deepLinkLesson, setDeepLinkLesson] = useState<string | null>(null);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error('Failed to load workspace state.');
      const json = (await res.json()) as AppBootstrap;
      setState(json);
      setLoadError(null);
    } catch (err) {
      setLoadError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  async function handleResetDemo() {
    setResetting(true);
    try {
      await fetch('/api/reset', { method: 'POST' });
      await fetchState();
    } finally {
      setResetting(false);
    }
  }

  function handleNavigate(view: ViewKey) {
    setActiveView(view);
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F766E] text-white">
            <Shield className="h-4 w-4" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            TradeKavach 2.0
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNavigate(item.key)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0F766E]/10 text-[#0F766E]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Wallet Summary */}
        {state && (
          <div className="border-t border-slate-200 p-4 space-y-3">
            <div>
              <div className="text-[11px] font-medium text-slate-500">Virtual Equity</div>
              <div className="font-mono mt-0.5 text-base font-semibold tabular-nums text-slate-900">
                {formatINR(state.summary.equity)}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">{state.user.displayName}</div>
            </div>
            <button
              type="button"
              onClick={handleResetDemo}
              disabled={resetting}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" />
              {resetting ? 'Resetting...' : 'Reset Study Data'}
            </button>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 flex w-64 flex-col bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0F766E] text-white">
                  <Shield className="h-3.5 w-3.5" />
                </div>
                <span className="font-display text-sm font-bold text-slate-900">TradeKavach 2.0</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3" aria-label="Mobile navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNavigate(item.key)}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      active ? 'bg-[#0F766E]/10 text-[#0F766E]' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:h-16 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-base">
                {VIEW_TITLES[activeView]}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-4 text-xs text-slate-500">
            {state && (
              <span className="hidden font-mono font-medium tabular-nums text-slate-700 sm:inline">
                Cash {formatINR(state.user.virtualBalance)}
              </span>
            )}
            <span className="hidden md:inline text-slate-400">·</span>
            <span className="hidden md:inline">NSE Study Desk</span>
          </div>
        </header>

        {/* Scrollable page body */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {loadError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
              {loadError}
            </div>
          ) : !state ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Loading TradeKavach 2.0...
            </div>
          ) : (
            <>
              {activeView === 'trade' && (
                <TradeView
                  user={state.user}
                  holdings={state.holdings}
                  recentTrades={state.recentTrades}
                  summary={state.summary}
                  onStateUpdated={fetchState}
                  onNavigateAnalysis={(t) => {
                    setDeepLinkTicker(t);
                    setActiveView('analysis');
                  }}
                />
              )}
              {activeView === 'academy' && (
                <AcademyView
                  initialLessonId={deepLinkLesson}
                  onQuizSaved={fetchState}
                />
              )}
              {activeView === 'analysis' && (
                <AnalysisView
                  initialTicker={deepLinkTicker}
                  onOpenLesson={(lessonId) => {
                    setDeepLinkLesson(lessonId);
                    setActiveView('academy');
                  }}
                />
              )}
              {activeView === 'analytics' && <AnalyticsView />}
              {activeView === 'evaluation' && <EvaluationView />}
            </>
          )}
        </main>

        {/* Global Educational Disclaimer Footer */}
        <footer className="border-t border-slate-200 bg-white px-4 py-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1280px] text-center text-xs leading-relaxed text-slate-500">
            <p className="font-medium text-slate-600">{EDUCATIONAL_DISCLAIMER_EN}</p>
            <p className="font-tamil mt-0.5 text-[11px] text-slate-400">{EDUCATIONAL_DISCLAIMER_TA}</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
