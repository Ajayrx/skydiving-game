-- ============================================================
-- Cloudflare D1 (SQLite) Schema for SKYDIVING Global Leaderboard
-- Scales cleanly to 1,00,000+ (1 lakh+) players on the free tier!
--
-- Ranking rule:
--   1. Highest score (1000 down to 0)
--   2. LOWEST tries (3 tries beats 19 tries beats 414 tries)
--   3. Closest distance (meters)
--
-- Run in Cloudflare Dashboard -> D1 -> Console (or via wrangler):
--   wrangler d1 execute skydiving-db --file=./db/schema.sql
-- ============================================================

CREATE TABLE IF NOT EXISTS scores (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  score       INTEGER NOT NULL,
  tries       INTEGER NOT NULL,      -- tries count when best score was achieved
  total_tries INTEGER NOT NULL,      -- lifetime jumps by this player
  distance    REAL NOT NULL,
  sink_speed  REAL NOT NULL,
  country     TEXT DEFAULT '',
  updated_at  INTEGER NOT NULL
);

-- Composite covering index makes BOTH Top-100 and exact rank out of 1,00,000+ instantaneous!
CREATE INDEX IF NOT EXISTS idx_scores_rank
  ON scores (score DESC, tries ASC, distance ASC);

CREATE TABLE IF NOT EXISTS stats (
  id       INTEGER PRIMARY KEY CHECK (id = 1),
  pilots   INTEGER NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  perfects INTEGER NOT NULL DEFAULT 0
);

INSERT OR IGNORE INTO stats (id, pilots, attempts, perfects) VALUES (1, 0, 0, 0);

-- Lightweight IP-hash rate limit table (auto-pruned, zero raw IPs stored)
CREATE TABLE IF NOT EXISTS rate_limits (
  ip_hash TEXT PRIMARY KEY,
  last_ts INTEGER NOT NULL
);
