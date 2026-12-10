-- Usage stats: the session summaries the game sends, only for players who
-- turned on "Send usage stats" (docs/integrations/usage-stats.md).
-- Additive: the live Worker keeps working while this applies.

-- D1's free plan allows 100,000 rows written a day for the whole site, and
-- every index entry is one more. So one request is one row, holding all its
-- sessions as JSON, and the table has no index but its primary key: storing a
-- batch of 1 to 10 sessions writes exactly 1 row. The report and the daily
-- retention delete scan the table, which costs only reads.
--
-- WITHOUT ROWID makes the primary key the table itself, so looking up one
-- install's rows (duplicates, the daily cap, a forget) reads only those rows,
-- at no extra write.
CREATE TABLE IF NOT EXISTS usage_batches (
  -- HMAC(USAGE_SALT, install_id). The raw install id is never stored.
  install_hash TEXT NOT NULL,
  received_at TEXT NOT NULL,
  -- The stored sessions, as parsed by src/lib/usage-summary.ts.
  sessions_json TEXT NOT NULL,
  PRIMARY KEY (install_hash, received_at)
) WITHOUT ROWID;
