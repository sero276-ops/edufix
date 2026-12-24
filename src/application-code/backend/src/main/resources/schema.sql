-- PostgreSQL 16 и новее. Запускать повторно безопасно: существующие таблицы и строки не меняются.

CREATE TABLE IF NOT EXISTS users (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    external_id TEXT NOT NULL UNIQUE,   -- guest:<UUID> или sub из токена
    name        TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS problems (
    id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id   UUID NOT NULL,
    image_key TEXT,
    latex     TEXT,
    topic     TEXT,
    status    TEXT NOT NULL DEFAULT 'NEW'
);

CREATE TABLE IF NOT EXISTS hints (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    problem_id UUID NOT NULL,
    level      INT NOT NULL,
    content    TEXT NOT NULL,
    verified   BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ
);

-- Для баз, созданных до появления created_at
ALTER TABLE hints ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS topic_progress (
    user_id    UUID NOT NULL,
    topic      TEXT NOT NULL,
    attempts   INT NOT NULL DEFAULT 0,
    error_rate NUMERIC NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, topic)
);

CREATE TABLE IF NOT EXISTS tests (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title        TEXT NOT NULL,
    topic        TEXT,
    time_limit_s INT NOT NULL,
    strict_mode  BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS questions (
    id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    test_id UUID NOT NULL,
    latex   TEXT NOT NULL,
    answer  TEXT NOT NULL,
    points  INT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS attempts (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        UUID NOT NULL,
    test_id        UUID NOT NULL,
    status         TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    started_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_heartbeat TIMESTAMPTZ NOT NULL DEFAULT now(),
    score          NUMERIC
);

CREATE TABLE IF NOT EXISTS answers (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attempt_id  UUID NOT NULL,
    question_id UUID NOT NULL,
    value       TEXT,
    is_correct  BOOLEAN
);

-- Сколько раз пользователь обратился к ИИ за день (защита бесплатной квоты)
CREATE TABLE IF NOT EXISTS ai_usage (
    user_id UUID NOT NULL,
    day     DATE NOT NULL,
    calls   INT NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day)
);

-- Поиск по пользователю, попытке и задаче без просмотра всей таблицы
CREATE INDEX IF NOT EXISTS attempts_user_idx ON attempts (user_id);
CREATE INDEX IF NOT EXISTS answers_attempt_idx ON answers (attempt_id);
CREATE INDEX IF NOT EXISTS hints_problem_idx ON hints (problem_id);
CREATE INDEX IF NOT EXISTS ai_usage_day_idx ON ai_usage (day);
