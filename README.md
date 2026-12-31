# TradeKavach 2.0 — Educational Multi-Agent Trading Intelligence & Risk Guardrail System

> **Educational purpose only. Not SEBI-registered investment advice. No buy/sell tips or profit guarantees.**

TradeKavach 2.0 helps beginners learn Indian equity markets (NSE/BSE) safely using virtual paper trading, behavioural risk guardrails, Tamil voice alerts, a bilingual RAG AI tutor, a 6-agent self-verification analysis pipeline, Multi-Armed Bandit warning personalization, smart analytics with downloadable PDF reports, and a reproducible evaluation suite.

## Architecture Overview

```mermaid
flowchart TD
    UI[React + Vite + Recharts UI] --> API[Express Backend server.ts]
    API --> Store[(JSON Store / PostgreSQL schema.sql)]
    API --> Risk[Risk Guardrails & UCB1 Multi-Armed Bandit]
    API --> RAG[TF-IDF Cosine RAG Retriever]
    API --> Verifier[Self-Verification Engine]
    API --> Agents[6-Agent Analysis Pipeline]
    API --> Gemini[Server-Side Gemini API & Tamil TTS]
    API --> PDF[PDF Export: ReportLab / PDFKit]
```

## Implemented Modules

1. **Paper Trading & Risk Guardrails** (`/src/components/TradeView.tsx`, `/src/lib/riskEngine.ts`)
   - Virtual ₹1,00,000 balance with NSE study quotes (`RELIANCE.NS`, `TCS.NS`, `INFY.NS`, `HDFCBANK.NS`, `ICICIBANK.NS`, `ITC.NS`) and custom ticker lookup.
   - Pre-order mood logging (`Calm`, `Bayam`, `Avasaram`).
   - 3 Guardrail Rules: Revenge Trade (10 min post-loss), Over-Trading (>5 trades/hr), and Daily Limit hard block.
   - Dynamic Tamil warning generation and audio playback via server-side TTS (`/api/tts/tamil`) with browser speech fallback.

2. **Stock Market Academy & Bilingual AI Tutor (RAG)** (`/src/components/AcademyView.tsx`, `/src/lib/rag.ts`)
   - 6 structured bilingual modules covering Stocks/NSE/BSE, IPOs, Mutual Funds/SIP, Bull/Bear cycles, Risk Management, and Fundamental/Technical Analysis.
   - Pre-Test & Post-Test quizzes persisted with Before vs After progress tracking.
   - Bilingual English/Tamil AI Tutor retrieving relevant Academy lesson chunks with strict education-only guardrails.

3. **6-Agent Stock Analysis & Self-Verification Engine** (`/src/components/AnalysisView.tsx`, `/src/lib/verifier.ts`)
   - Sequential pipeline: Stock Analysis, Market Research, Behaviour Analysis, Verification, Risk Assessment (0–100 score + 95% 1-day VaR), and AI Coach.
   - Strict verification rule: never marks a claim `Verified` without numeric match, valid source URL, and valid date.

4. **Smart Analytics, Multi-Armed Bandit & PDF Export** (`/src/components/AnalyticsView.tsx`, `/backend/pdf_report.py`, `/server/pdfExport.ts`)
   - Mood vs P&L bar chart, Warning Type Effectiveness (UCB1 cancel rate per arm), Quiz Score Before vs After comparison, and Warning Impact cards.
   - One-click **Export PDF Report** downloading an A4 PDF containing the Mood vs P&L vector chart, Warning Impact Summary, Bandit stats, Quiz improvements, and educational disclaimer footer.
   - Standalone Python ReportLab script available at `backend/pdf_report.py` (`pip install -r requirements.txt`).

5. **Evaluation Suite** (`/src/components/EvaluationView.tsx`, `/src/lib/rules.test.ts`)
   - 20-claim Verification Engine accuracy benchmark (Precision, Recall, Accuracy).
   - Deterministic Multi-Armed Bandit convergence simulator (120 / 240 / 480 rounds).
   - Unit tests via `npx tsx --test src/lib/rules.test.ts`.

## Commands

```bash
# Run unit tests
npx tsx --test src/lib/rules.test.ts

# Start development server (Express + Vite on port 3000)
npm run dev

# Build for production
npm run build
npm start

# Run standalone Python ReportLab PDF export
pip install -r requirements.txt
python3 backend/pdf_report.py analytics.json report.pdf
```

## Database Schema

PostgreSQL relational schema matching all 7 core tables (`users`, `paper_trades`, `mood_logs`, `risk_warnings`, `quiz_scores`, `verification_logs`, `bandit_stats`) is located at `database/schema.sql`.
