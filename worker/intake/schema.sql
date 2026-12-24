CREATE TABLE IF NOT EXISTS shops (
  id         TEXT PRIMARY KEY,
  email      TEXT NOT NULL UNIQUE,
  status     TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','rejected')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  data       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shops_status ON shops(status);

CREATE TABLE IF NOT EXISTS attempts (
  ip_hash TEXT NOT NULL,
  ts      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_attempts ON attempts(ip_hash, ts);
