import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Clock, ShieldAlert, Volume2, VolumeX, X } from 'lucide-react';
import { BANDIT_ARMS } from '../lib/constants';
import { formatINR } from '../lib/marketData';
import type { GuardrailEvaluation, Mood, TradeSide } from '../lib/types';

interface GuardrailModalProps {
  open: boolean;
  ticker: string;
  side: TradeSide;
  quantity: number;
  mood: Mood;
  evaluation: GuardrailEvaluation | null;
  submitting: boolean;
  onCancel: () => void;
  onProceed: () => void;
}

export function GuardrailModal({
  open,
  ticker,
  side,
  quantity,
  mood,
  evaluation,
  submitting,
  onCancel,
  onProceed,
}: GuardrailModalProps) {
  const [countdown, setCountdown] = useState(0);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioStatus, setAudioStatus] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!open || !evaluation) return;
    setAudioStatus(null);
    setAudioPlaying(false);
    if (evaluation.warningStyle === 'wait_timer_60s' && !evaluation.blocked) {
      setCountdown(60);
    } else {
      setCountdown(0);
    }
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [open, evaluation]);

  useEffect(() => {
    if (!open || countdown <= 0) return;
    const id = window.setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, countdown]);

  if (!open || !evaluation) return null;

  const armMeta = BANDIT_ARMS.find((a) => a.id === evaluation.warningStyle);
  const ruleLabel =
    evaluation.rule === 'DAILY_LIMIT'
      ? 'Daily Limit Reached — Order Blocked'
      : evaluation.rule === 'REVENGE_TRADE'
        ? 'Revenge Trade Guardrail'
        : 'Over-Trading Guardrail';

  async function handlePlayTamilAudio() {
    if (!evaluation) return;
    setAudioStatus(null);
    setAudioLoading(true);
    try {
      const res = await fetch('/api/tts/tamil', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: evaluation.messageTa }),
      });
      if (res.ok) {
        const data = (await res.json()) as { audioBase64: string; mimeType: string };
        const audio = new Audio(`data:${data.mimeType};base64,${data.audioBase64}`);
        audioRef.current = audio;
        audio.onended = () => setAudioPlaying(false);
        audio.onerror = () => {
          setAudioPlaying(false);
          setAudioStatus('Audio playback unavailable in this browser.');
        };
        setAudioPlaying(true);
        await audio.play();
        setAudioStatus('Playing Tamil voice guardrail alert.');
        return;
      }
      // Browser speech fallback if server TTS is unavailable
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(evaluation.messageTa);
        utter.lang = 'ta-IN';
        utter.rate = 0.92;
        utter.onend = () => setAudioPlaying(false);
        utter.onerror = () => setAudioPlaying(false);
        setAudioPlaying(true);
        window.speechSynthesis.speak(utter);
        setAudioStatus('Playing Tamil alert via browser speech synthesizer.');
      } else {
        setAudioStatus('Voice playback unavailable right now — read the Tamil alert below.');
      }
    } catch {
      if ('speechSynthesis' in window) {
        const utter = new SpeechSynthesisUtterance(evaluation.messageTa);
        utter.lang = 'ta-IN';
        utter.rate = 0.92;
        utter.onend = () => setAudioPlaying(false);
        setAudioPlaying(true);
        window.speechSynthesis.speak(utter);
        setAudioStatus('Playing Tamil alert via browser speech synthesizer.');
      } else {
        setAudioStatus('Voice playback unavailable right now — read the Tamil alert below.');
      }
    } finally {
      setAudioLoading(false);
    }
  }

  function handleStopAudio() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setAudioPlaying(false);
  }

  const proceedDisabled = submitting || evaluation.blocked || countdown > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guardrail-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                evaluation.blocked ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              {evaluation.blocked ? <ShieldAlert className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
            </div>
            <div>
              <h2 id="guardrail-modal-title" className="text-base font-semibold text-slate-900">
                {ruleLabel}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {side} {quantity} {ticker} · Mood: {mood} · Style: {armMeta?.label ?? evaluation.warningStyle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close warning dialog"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-6 py-5">
          {/* English guidance */}
          <p className="text-sm leading-relaxed text-slate-700">{evaluation.messageEn}</p>

          {/* Tamil Alert Block */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-600">Tamil Warning Alert · தமிழ் எச்சரிக்கை</span>
              <div className="flex items-center gap-2">
                {audioPlaying ? (
                  <button
                    type="button"
                    onClick={handleStopAudio}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
                  >
                    <VolumeX className="h-3.5 w-3.5" />
                    Stop Audio
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePlayTamilAudio}
                    disabled={audioLoading}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#0F766E] px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-[#115E59] disabled:opacity-60 whitespace-nowrap"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    {audioLoading ? 'Loading Voice...' : 'Play Tamil Warning'}
                  </button>
                )}
              </div>
            </div>
            <p className="font-tamil mt-2.5 text-sm leading-relaxed font-medium text-slate-900">
              {evaluation.messageTa}
            </p>
            {audioStatus && <p className="mt-2 text-xs text-slate-500">{audioStatus}</p>}
          </div>

          {/* 60-second cooling off timer when Bandit selects wait_timer_60s */}
          {evaluation.warningStyle === 'wait_timer_60s' && !evaluation.blocked && (
            <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/60 px-4 py-3">
              <div className="flex items-center gap-2 text-sm text-amber-900">
                <Clock className="h-4 w-4 text-amber-700" />
                <span>
                  {countdown > 0
                    ? 'Cooling-off pause active before proceeding'
                    : 'Cooling-off pause complete. Review calmly before deciding.'}
                </span>
              </div>
              <span className="font-mono text-sm font-semibold tabular-nums text-amber-900">
                {countdown > 0 ? `${countdown}s` : 'Ready'}
              </span>
            </div>
          )}

          {/* Exposure metrics row */}
          <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-lg border border-slate-200 bg-white text-center">
            <div className="px-3 py-2.5">
              <div className="text-[11px] font-medium text-slate-500">Order Exposure</div>
              <div className="font-mono mt-0.5 text-sm font-semibold tabular-nums text-slate-900">
                {formatINR(evaluation.estimatedExposure)}
              </div>
            </div>
            <div className="px-3 py-2.5">
              <div className="text-[11px] font-medium text-slate-500">Est. Loss at Risk</div>
              <div className="font-mono mt-0.5 text-sm font-semibold tabular-nums text-red-700">
                {formatINR(evaluation.estimatedLossAtRisk)}
              </div>
            </div>
            <div className="px-3 py-2.5">
              <div className="text-[11px] font-medium text-slate-500">Trades (1h / Today)</div>
              <div className="font-mono mt-0.5 text-sm font-semibold tabular-nums text-slate-900">
                {evaluation.tradesLastHour} / {evaluation.dailyTradesCount}
              </div>
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5 rounded-b-xl">
          {!evaluation.blocked && (
            <button
              type="button"
              onClick={onProceed}
              disabled={proceedDisabled}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
            >
              {countdown > 0 ? `Proceed Anyway (${countdown}s)` : 'Proceed Anyway'}
            </button>
          )}
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#115E59] disabled:opacity-60 whitespace-nowrap"
          >
            {evaluation.blocked ? 'Acknowledge & Close' : 'Cancel Order (Recommended)'}
          </button>
        </div>
      </div>
    </div>
  );
}
