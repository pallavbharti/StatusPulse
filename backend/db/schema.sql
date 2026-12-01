-- Kaunsi website check karni hai
CREATE TABLE IF NOT EXISTS monitors (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  interval_seconds INTEGER NOT NULL DEFAULT 60,
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Har check ka result
CREATE TABLE IF NOT EXISTS checks (
  id BIGSERIAL PRIMARY KEY,
  monitor_id INTEGER NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  is_up BOOLEAN NOT NULL,
  status_code INTEGER,
  response_time_ms INTEGER,
  error TEXT,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_checks_monitor_time
  ON checks (monitor_id, checked_at DESC);

-- Site kab down hui, kab wapas aayi
CREATE TABLE IF NOT EXISTS incidents (
  id SERIAL PRIMARY KEY,
  monitor_id INTEGER NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  reason TEXT
);

-- Ek monitor ka ek time pe sirf EK open incident
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_open_incident
  ON incidents (monitor_id) WHERE resolved_at IS NULL;