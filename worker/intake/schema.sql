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

CREATE TABLE IF NOT EXISTS rfqs (
  id         TEXT PRIMARY KEY,
  shop_id    TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','forwarded','closed','spam')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  email      TEXT NOT NULL,
  data       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rfqs_status ON rfqs(status);
CREATE INDEX IF NOT EXISTS idx_rfqs_shop ON rfqs(shop_id);

CREATE TABLE IF NOT EXISTS claims (
  id         TEXT PRIMARY KEY,
  shop_id    TEXT NOT NULL,
  kind       TEXT NOT NULL CHECK (kind IN ('claim','remove','correct')),
  status     TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','done','rejected')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  email      TEXT NOT NULL,
  data       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_claims_status ON claims(status);
CREATE INDEX IF NOT EXISTS idx_claims_shop ON claims(shop_id);
