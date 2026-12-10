-- Usage stats: one summary per play session, sent by the game only for players
-- who turned on "Send usage stats" (docs/integrations/usage-stats.md).
-- Additive: the live Worker keeps working while this applies.

-- Every write here is billed as rows written, and each index adds one more per
-- row, so the table has exactly the two indexes it needs. No AUTOINCREMENT,
-- which would write to sqlite_sequence on every insert.
CREATE TABLE IF NOT EXISTS usage_sessions (
  id INTEGER PRIMARY KEY,
  -- HMAC(USAGE_SALT, install_id). The raw install id is never stored.
  install_hash TEXT NOT NULL,
  session_id TEXT NOT NULL,
  schema INTEGER NOT NULL,
  version TEXT NOT NULL,
  -- 1 when the version has no file in content/releases; the report leaves these out.
  unknown_version INTEGER NOT NULL DEFAULT 0,
  build TEXT,
  platform TEXT NOT NULL,
  os TEXT,
  gpu TEXT,
  cpu_cores INTEGER,
  ram_gb INTEGER,
  screen TEXT,
  ui_scale REAL,
  -- The hour the session started, UTC, as YYYY-MM-DDTHH:00:00.000Z.
  started TEXT NOT NULL,
  duration_s INTEGER NOT NULL,
  -- The maps: modes, frames, loads, use, blocks, outcomes.
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

-- A resend of a session is a duplicate. Its install_hash prefix also serves a
-- forget (delete every row of one install) and the per-install daily cap.
CREATE UNIQUE INDEX IF NOT EXISTS idx_usage_sessions_install_session
ON usage_sessions(install_hash, session_id);

-- The report's time filter and the daily retention delete.
CREATE INDEX IF NOT EXISTS idx_usage_sessions_started
ON usage_sessions(started);
