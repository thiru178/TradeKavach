-- TradeKavach 2.0 — PostgreSQL Relational Schema
-- Educational purpose only. Not SEBI-registered investment advice.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    display_name VARCHAR(120) NOT NULL DEFAULT 'Student Trader',
    email VARCHAR(255) UNIQUE,
    preferred_language VARCHAR(8) NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'ta')),
    virtual_balance NUMERIC(14, 2) NOT NULL DEFAULT 100000.00,
    daily_trade_limit INTEGER NOT NULL DEFAULT 10,
    daily_loss_limit NUMERIC(12, 2) NOT NULL DEFAULT 5000.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS paper_trades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ticker VARCHAR(24) NOT NULL,
    side VARCHAR(4) NOT NULL CHECK (side IN ('BUY', 'SELL')),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    price NUMERIC(12, 2) NOT NULL CHECK (price > 0),
    order_value NUMERIC(14, 2) NOT NULL,
    realized_pnl NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    mood VARCHAR(16) NOT NULL CHECK (mood IN ('Calm', 'Bayam', 'Avasaram')),
    warning_triggered BOOLEAN NOT NULL DEFAULT FALSE,
    warning_action VARCHAR(20) CHECK (warning_action IN ('CANCELLED', 'PROCEEDED', 'BLOCKED', NULL)),
    executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mood_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ticker VARCHAR(24) NOT NULL,
    mood VARCHAR(16) NOT NULL CHECK (mood IN ('Calm', 'Bayam', 'Avasaram')),
    note TEXT,
    logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS risk_warnings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ticker VARCHAR(24) NOT NULL,
    rule_triggered VARCHAR(32) NOT NULL CHECK (rule_triggered IN ('REVENGE_TRADE', 'OVERTRADING', 'DAILY_LIMIT')),
    warning_style VARCHAR(32) NOT NULL CHECK (warning_style IN ('text_warning', 'tamil_voice_warning', 'wait_timer_60s')),
    message_en TEXT NOT NULL,
    message_ta TEXT NOT NULL,
    user_action VARCHAR(16) NOT NULL CHECK (user_action IN ('CANCELLED', 'PROCEEDED', 'BLOCKED')),
    reward SMALLINT NOT NULL CHECK (reward IN (0, 1)),
    estimated_exposure NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    estimated_saved NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quiz_scores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id VARCHAR(64) NOT NULL,
    lesson_title VARCHAR(160) NOT NULL,
    before_score NUMERIC(5, 2) NOT NULL CHECK (before_score >= 0 AND before_score <= 100),
    after_score NUMERIC(5, 2) NOT NULL CHECK (after_score >= 0 AND after_score <= 100),
    questions_count INTEGER NOT NULL DEFAULT 3,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS verification_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticker VARCHAR(24) NOT NULL,
    claim_text TEXT NOT NULL,
    claimed_metric VARCHAR(64) NOT NULL,
    claimed_value NUMERIC(14, 4),
    reference_value NUMERIC(14, 4),
    source_url TEXT,
    source_date DATE,
    verdict VARCHAR(16) NOT NULL CHECK (verdict IN ('Verified', 'Unverified', 'Conflicting')),
    reason TEXT NOT NULL,
    verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bandit_stats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    arm_name VARCHAR(32) NOT NULL CHECK (arm_name IN ('text_warning', 'tamil_voice_warning', 'wait_timer_60s')),
    pulls INTEGER NOT NULL DEFAULT 0,
    rewards INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, arm_name)
);

CREATE INDEX IF NOT EXISTS idx_paper_trades_user_time ON paper_trades (user_id, executed_at DESC);
CREATE INDEX IF NOT EXISTS idx_risk_warnings_user_time ON risk_warnings (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_verification_logs_ticker ON verification_logs (ticker, verified_at DESC);
