-- Sliding-window IP-hash rate limits for POST /api/contact
-- Apply with: wrangler d1 migrations apply plumbob-lineage-db

CREATE TABLE IF NOT EXISTS contact_rate_limits (
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_contact_rate_ip_created
  ON contact_rate_limits(ip_hash, created_at);
