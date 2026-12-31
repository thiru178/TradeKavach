import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, MessageSquare, Send } from 'lucide-react';
import type { Language, LessonModule, QuizQuestion, QuizScore } from '../lib/types';

interface AcademyViewProps {
  initialLessonId?: string | null;
  onQuizSaved: () => Promise<void>;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language: Language;
  adviceGuardrailTriggered?: boolean;
  sources?: Array<{
    lessonId: string;
    lessonTitle: string;
    tamilTitle: string;
    excerpt: string;
    score: number;
  }>;
}

export function AcademyView({ initialLessonId, onQuizSaved }: AcademyViewProps) {
  const [activeTab, setActiveTab] = useState<'academy' | 'tutor'>('academy');
  const [lessons, setLessons] = useState<LessonModule[]>([]);
  const [quizScores, setQuizScores] = useState<QuizScore[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<string>('stocks-nse-bse');
  const [lessonLang, setLessonLang] = useState<Language>('en');

  const [quizPhase, setQuizPhase] = useState<'none' | 'pre' | 'post'>('none');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<{ phase: 'pre' | 'post'; scorePct: number; correct: number; total: number } | null>(null);
  const [savingQuiz, setSavingQuiz] = useState(false);

  // RAG Tutor chat state
  const [tutorLang, setTutorLang] = useState<Language>('en');
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [tutorError, setTutorError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      language: 'en',
      text: 'Welcome to the TradeKavach Bilingual AI Tutor. Ask any beginner question about stocks, NSE/BSE, IPOs, SIPs, Bull/Bear markets, or Risk Management in English or Tamil. I provide strictly educational explanations grounded in our Academy lessons — never buy/sell tips.',
    },
  ]);

  useEffect(() => {
    fetch('/api/academy/lessons')
      .then((r) => r.json())
      .then((data) => {
        setLessons(data.lessons ?? []);
        setQuizScores(data.quizScores ?? []);
      });
  }, []);

  useEffect(() => {
    if (initialLessonId && lessons.some((l) => l.id === initialLessonId)) {
      setSelectedLessonId(initialLessonId);
      setActiveTab('academy');
      setQuizPhase('none');
      setQuizResult(null);
    }
  }, [initialLessonId, lessons]);

  const selectedLesson = lessons.find((l) => l.id === selectedLessonId) ?? lessons[0];
  const selectedScore = quizScores.find((q) => q.lessonId === selectedLesson?.id);

  const activeQuestions: QuizQuestion[] =
    selectedLesson && quizPhase !== 'none'
      ? quizPhase === 'pre'
        ? selectedLesson.preQuiz
        : selectedLesson.postQuiz
      : [];

  async function handleSubmitQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedLesson || quizPhase === 'none') return;
    const total = activeQuestions.length;
    const correct = activeQuestions.filter((q) => answers[q.id] === q.correctIndex).length;
    const scorePct = Math.round((correct / total) * 100);

    setSavingQuiz(true);
    try {
      const res = await fetch('/api/academy/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lessonId: selectedLesson.id,
          phase: quizPhase,
          scorePct,
          questionsCount: total,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setQuizScores(data.quizScores);
        setQuizResult({ phase: quizPhase, scorePct, correct, total });
        await onQuizSaved();
      }
    } finally {
      setSavingQuiz(false);
    }
  }

  async function handleAskTutor(promptText?: string) {
    const q = (promptText ?? question).trim();
    if (!q || asking) return;
    setTutorError(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      language: tutorLang,
      text: q,
    };
    setMessages((prev) => [...prev, userMsg]);
    setQuestion('');
    setAsking(true);

    try {
      const res = await fetch('/api/tutor/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, language: tutorLang }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTutorError(data.error || 'Could not reach AI Tutor.');
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          language: tutorLang,
          text: data.answer,
          adviceGuardrailTriggered: data.adviceGuardrailTriggered,
          sources: data.sources,
        },
      ]);
    } catch {
      setTutorError('Network error while contacting the AI Tutor.');
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Segmented top switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-lg bg-slate-200/70 p-1" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'academy'}
            onClick={() => setActiveTab('academy')}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'academy' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Stock Market Academy
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tutor'}
            onClick={() => setActiveTab('tutor')}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'tutor' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Bilingual AI Tutor (RAG)
          </button>
        </div>

        <span className="text-xs text-slate-500">
          {quizScores.length} of {lessons.length} modules benchmarked · Strictly education-only
        </span>
      </div>

      {activeTab === 'academy' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Lesson list */}
          <aside className="rounded-xl border border-slate-200 bg-white p-3 lg:col-span-4">
            <div className="px-2 pb-2 text-xs font-semibold text-slate-500">Curriculum Modules</div>
            <div className="space-y-1">
              {lessons.map((lesson) => {
                const sc = quizScores.find((q) => q.lessonId === lesson.id);
                const active = lesson.id === selectedLesson?.id;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => {
                      setSelectedLessonId(lesson.id);
                      setQuizPhase('none');
                      setQuizResult(null);
                      setAnswers({});
                    }}
                    className={`w-full rounded-lg px-3 py-2.5 text-left transition-colors ${
                      active ? 'bg-[#0F766E]/10 text-[#0F766E]' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{lesson.title}</span>
                      {sc && (
                        <span className="font-mono text-[11px] font-medium tabular-nums text-emerald-700">
                          {sc.beforeScore}%→{sc.afterScore}%
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {lesson.category} · {lesson.readTimeMin} min read
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Lesson content & quiz */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8">
            {!selectedLesson ? (
              <div className="py-12 text-center text-sm text-slate-500">Loading Academy curriculum...</div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <div className="text-xs text-slate-500">
                      {selectedLesson.category} · {selectedLesson.readTimeMin} min read
                      {selectedScore
                        ? ` · Pre: ${selectedScore.beforeScore}% · Post: ${selectedScore.afterScore}%`
                        : ''}
                    </div>
                    <h2 className="mt-1 text-xl font-semibold text-slate-900">
                      {lessonLang === 'ta' ? selectedLesson.tamilTitle : selectedLesson.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-md bg-slate-100 p-0.5">
                      <button
                        type="button"
                        onClick={() => setLessonLang('en')}
                        className={`rounded px-2.5 py-1 text-xs font-medium ${
                          lessonLang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                        }`}
                      >
                        EN
                      </button>
                      <button
                        type="button"
                        onClick={() => setLessonLang('ta')}
                        className={`font-tamil rounded px-2.5 py-1 text-xs font-medium ${
                          lessonLang === 'ta' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                        }`}
                      >
                        தமிழ்
                      </button>
                    </div>
                  </div>
                </div>

                {quizPhase === 'none' ? (
                  <div className="mt-5 space-y-5">
                    <p
                      className={`text-sm leading-relaxed text-slate-700 ${lessonLang === 'ta' ? 'font-tamil text-[15px]' : ''}`}
                    >
                      {lessonLang === 'ta' ? selectedLesson.tamilSummary : selectedLesson.summary}
                    </p>

                    <div className="space-y-3 text-sm leading-relaxed text-slate-700">
                      {selectedLesson.contentMarkdown.split('\n\n').map((para, idx) => (
                        <p key={idx}>{para.replace(/\*\*|`/g, '')}</p>
                      ))}
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                      <h3 className="text-xs font-semibold text-slate-900">Key Takeaways</h3>
                      <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                        {selectedLesson.keyTakeaways.map((item, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
                      <button
                        type="button"
                        onClick={() => {
                          setAnswers({});
                          setQuizResult(null);
                          setQuizPhase('pre');
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                      >
                        Take Pre-Test ({selectedLesson.preQuiz.length} Qs)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAnswers({});
                          setQuizResult(null);
                          setQuizPhase('post');
                        }}
                        className="rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#115E59] whitespace-nowrap"
                      >
                        Take Post-Test ({selectedLesson.postQuiz.length} Qs)
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitQuiz} className="mt-5 space-y-5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {quizPhase === 'pre' ? 'Pre-Test Baseline Check' : 'Post-Test Mastery Check'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          setQuizPhase('none');
                          setQuizResult(null);
                        }}
                        className="text-xs font-medium text-slate-500 hover:text-slate-900"
                      >
                        Back to Lesson
                      </button>
                    </div>

                    {activeQuestions.map((q, qIdx) => (
                      <div key={q.id} className="rounded-lg border border-slate-200 p-4">
                        <div className="text-sm font-medium text-slate-900">
                          {qIdx + 1}. {q.question}
                        </div>
                        <div className="mt-3 space-y-2">
                          {q.options.map((opt, optIdx) => {
                            const selected = answers[q.id] === optIdx;
                            const showReview = Boolean(quizResult);
                            const isCorrect = optIdx === q.correctIndex;
                            return (
                              <label
                                key={optIdx}
                                className={`flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2 text-xs transition-colors ${
                                  showReview && isCorrect
                                    ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                                    : showReview && selected && !isCorrect
                                      ? 'border-red-400 bg-red-50 text-red-900'
                                      : selected
                                        ? 'border-[#0F766E] bg-[#0F766E]/5 text-slate-900'
                                        : 'border-slate-200 hover:bg-slate-50'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={q.id}
                                  disabled={Boolean(quizResult)}
                                  checked={selected}
                                  onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                                  className="accent-[#0F766E]"
                                />
                                <span>{opt}</span>
                              </label>
                            );
                          })}
                        </div>
                        {quizResult && <p className="mt-2.5 text-xs text-slate-600">{q.explanation}</p>}
                      </div>
                    ))}

                    {quizResult ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3">
                        <div className="text-sm font-medium text-emerald-900">
                          {quizResult.phase === 'pre' ? 'Pre-Test' : 'Post-Test'} saved: {quizResult.correct}/
                          {quizResult.total} ({quizResult.scorePct}%)
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setQuizPhase('none');
                            setQuizResult(null);
                          }}
                          className="rounded-lg bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#115E59]"
                        >
                          Done
                        </button>
                      </div>
                    ) : (
                      <button
                        type="submit"
                        disabled={savingQuiz || Object.keys(answers).length < activeQuestions.length}
                        className="rounded-lg bg-[#0F766E] px-5 py-2 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-50"
                      >
                        {savingQuiz ? 'Saving Score...' : 'Submit Quiz & Save Progress'}
                      </button>
                    )}
                  </form>
                )}
              </>
            )}
          </section>
        </div>
      ) : (
        /* Bilingual AI Tutor RAG Interface */
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Bilingual AI Tutor (Academy RAG)</h2>
              <p className="text-xs text-slate-500">
                Retrieves relevant Academy chunks before answering · Education only, zero buy/sell tips
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setTutorLang('en')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tutorLang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setTutorLang('ta')}
                className={`font-tamil rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tutorLang === 'ta' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                தமிழ்
              </button>
            </div>
          </div>

          {/* Starter chips */}
          <div className="mt-3 flex flex-wrap gap-2">
            {(tutorLang === 'ta'
              ? [
                  'SIP மற்றும் மியூச்சுவல் ஃபண்ட் என்றால் என்ன?',
                  'Revenge trading ஏன் ஆபத்தானது?',
                  'P/E Ratio எப்படி பார்ப்பது?',
                ]
              : [
                  'How does SIP rupee-cost averaging work?',
                  'Explain the difference between NSE and BSE.',
                  'Should I buy TCS stock today for guaranteed profit?',
                ]
            ).map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => handleAskTutor(sample)}
                className={`rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 transition-colors hover:bg-slate-100 ${
                  tutorLang === 'ta' ? 'font-tamil' : ''
                }`}
              >
                {sample}
              </button>
            ))}
          </div>

          {/* Chat messages */}
          <div className="mt-4 max-h-[420px] space-y-4 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            {messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#0F766E] text-white'
                      : 'border border-slate-200 bg-white text-slate-800'
                  } ${m.language === 'ta' ? 'font-tamil' : ''}`}
                >
                  {m.adviceGuardrailTriggered && (
                    <div className="mb-1.5 text-[11px] font-semibold text-amber-700">
                      Education-Only Guardrail Applied
                    </div>
                  )}
                  <div className="whitespace-pre-wrap">{m.text}</div>
                </div>
                {m.sources && m.sources.length > 0 && (
                  <div className="mt-1.5 flex max-w-[85%] flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
                    <span className="font-medium text-slate-600">Retrieved lessons:</span>
                    {m.sources.slice(0, 3).map((s, idx) => (
                      <span key={idx}>
                        {s.lessonTitle} ({s.score.toFixed(2)})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {asking && (
              <div className="text-xs text-slate-500">Searching Academy chunks and generating bilingual answer...</div>
            )}
          </div>

          {tutorError && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {tutorError}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskTutor();
            }}
            className="mt-4 flex gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                tutorLang === 'ta'
                  ? 'பங்குச் சந்தை பற்றி தமிழில் கேளுங்கள்...'
                  : 'Ask any beginner question about NSE, SIP, IPO, or risk management...'
              }
              aria-label="Ask AI Tutor question"
              className={`flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F766E] focus:outline-none ${
                tutorLang === 'ta' ? 'font-tamil' : ''
              }`}
            />
            <button
              type="submit"
              disabled={asking || !question.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#115E59] disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              Ask Tutor
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
