import { ACADEMY_LESSONS } from './academyContent';

export interface KnowledgeChunk {
  id: string;
  lessonId: string;
  lessonTitle: string;
  tamilTitle: string;
  category: string;
  text: string;
  terms: Set<string>;
  tf: Map<string, number>;
}

const STOP_WORDS = new Set([
  'the', 'is', 'in', 'on', 'at', 'to', 'a', 'an', 'of', 'and', 'or', 'for', 'with',
  'as', 'by', 'that', 'this', 'it', 'from', 'be', 'are', 'was', 'were', 'can', 'will',
  'what', 'how', 'why', 'when', 'where', 'which', 'who', 'does', 'do', 'about', 'me',
  'my', 'your', 'you', 'we', 'should', 'i', 'please', 'tell', 'explain',
]);

// Light bilingual keyword expansion so Tamil questions also match English technical chunks cleanly
const TAMIL_CONCEPT_HINTS: Array<[string, string[]]> = [
  ['பங்கு', ['stock', 'share', 'equity', 'nse', 'bse']],
  ['சந்தை', ['market', 'nse', 'bse', 'bull', 'bear']],
  ['நஷ்டம்', ['loss', 'risk', 'revenge', 'limit']],
  ['ஆபத்து', ['risk', 'volatility', 'var', 'guardrail']],
  ['இடர்', ['risk', 'management', 'position']],
  ['இடைவெளி', ['pause', 'revenge', 'timer']],
  ['பயம்', ['fear', 'bayam', 'panic', 'bear']],
  ['அவசரம்', ['urgency', 'avasaram', 'fomo', 'bull']],
  ['மியூச்சுவல்', ['mutual', 'fund', 'sip', 'diversified']],
  ['எஸ்ஐபி', ['sip', 'systematic', 'rupee', 'averaging']],
  ['ஐபிஓ', ['ipo', 'primary', 'rhp', 'asba', 'listing']],
  ['புல்', ['bull', 'uptrend', 'rally']],
  ['பியர்', ['bear', 'decline', 'downtrend']],
  ['அடிப்படை', ['fundamental', 'pe', 'dividend', 'market', 'cap']],
  ['தொழில்நுட்ப', ['technical', 'sma', 'rsi', 'volatility', 'beta']],
];

function tokenize(text: string): string[] {
  const lowered = text.toLowerCase();
  const baseTokens = lowered
    .replace(/[^\p{L}\p{N}\s/+-]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const expanded: string[] = [...baseTokens];
  for (const [taWord, enHints] of TAMIL_CONCEPT_HINTS) {
    if (lowered.includes(taWord)) {
      expanded.push(...enHints);
    }
  }
  return expanded;
}

function buildChunks(): KnowledgeChunk[] {
  const chunks: KnowledgeChunk[] = [];
  for (const lesson of ACADEMY_LESSONS) {
    const rawParts = [
      `${lesson.title} (${lesson.tamilTitle}). ${lesson.summary}`,
      ...lesson.keyTakeaways,
      ...lesson.contentMarkdown.split(/\n\n+/),
    ];

    rawParts.forEach((part, idx) => {
      const cleaned = part.replace(/\*\*/g, '').trim();
      if (cleaned.length < 25) return;
      const tokens = tokenize(`${lesson.title} ${lesson.category} ${cleaned}`);
      const tf = new Map<string, number>();
      for (const tok of tokens) {
        tf.set(tok, (tf.get(tok) ?? 0) + 1);
      }
      chunks.push({
        id: `${lesson.id}-chunk-${idx}`,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        tamilTitle: lesson.tamilTitle,
        category: lesson.category,
        text: cleaned,
        terms: new Set(tokens),
        tf,
      });
    });
  }
  return chunks;
}

const INDEXED_CHUNKS = buildChunks();
const DOC_COUNT = INDEXED_CHUNKS.length;
const IDF_MAP = new Map<string, number>();

for (const chunk of INDEXED_CHUNKS) {
  for (const term of chunk.terms) {
    IDF_MAP.set(term, (IDF_MAP.get(term) ?? 0) + 1);
  }
}
for (const [term, df] of IDF_MAP.entries()) {
  IDF_MAP.set(term, Math.log((DOC_COUNT + 1) / (df + 1)) + 1);
}

export interface RetrievedChunk {
  id: string;
  lessonId: string;
  lessonTitle: string;
  tamilTitle: string;
  category: string;
  text: string;
  score: number;
}

export function retrieveRelevantChunks(query: string, topK = 4): RetrievedChunk[] {
  const qTokens = tokenize(query);
  if (qTokens.length === 0) {
    return INDEXED_CHUNKS.slice(0, topK).map((c) => ({
      id: c.id,
      lessonId: c.lessonId,
      lessonTitle: c.lessonTitle,
      tamilTitle: c.tamilTitle,
      category: c.category,
      text: c.text,
      score: 0.1,
    }));
  }

  const qTf = new Map<string, number>();
  for (const t of qTokens) qTf.set(t, (qTf.get(t) ?? 0) + 1);

  let qNormSq = 0;
  const qVec = new Map<string, number>();
  for (const [t, freq] of qTf.entries()) {
    const w = freq * (IDF_MAP.get(t) ?? 1.0);
    qVec.set(t, w);
    qNormSq += w * w;
  }
  const qNorm = Math.sqrt(qNormSq) || 1;

  const scored = INDEXED_CHUNKS.map((chunk) => {
    let dot = 0;
    let dNormSq = 0;
    for (const [t, freq] of chunk.tf.entries()) {
      const dw = freq * (IDF_MAP.get(t) ?? 1.0);
      dNormSq += dw * dw;
      const qw = qVec.get(t);
      if (qw) dot += qw * dw;
    }
    const cosine = dot / (qNorm * (Math.sqrt(dNormSq) || 1));
    return {
      id: chunk.id,
      lessonId: chunk.lessonId,
      lessonTitle: chunk.lessonTitle,
      tamilTitle: chunk.tamilTitle,
      category: chunk.category,
      text: chunk.text,
      score: Number(cosine.toFixed(4)),
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}

export function isAdviceRequest(query: string): boolean {
  const lowered = query.toLowerCase();
  return /\b(should i buy|should i sell|give me a tip|which stock will double|guaranteed profit|buy now|sell now|target price|multibagger)\b/.test(
    lowered
  ) || /வாங்கலாமா|விற்கலாமா|லாப உத்தரவாதம்|டிப்ஸ்/.test(lowered);
}
