-- When2Spin Supabase / PostgreSQL Schema & TTL Cleanup Strategy

-- 1. Events Table (Minimalist JSON payload, indexed slug)
CREATE TABLE IF NOT EXISTS events (
  id VARCHAR(16) PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  dates JSONB NOT NULL, -- Array of date strings: ["2026-09-16", "2026-09-17"]
  time_start VARCHAR(5) NOT NULL DEFAULT '09:00',
  time_end VARCHAR(5) NOT NULL DEFAULT '17:00',
  time_interval INT NOT NULL DEFAULT 30,
  duration_minutes INT NOT NULL DEFAULT 30,
  location_type VARCHAR(16),
  location_detail VARCHAR(120),
  respond_by TIMESTAMPTZ,
  expected_participants INT,
  timezone VARCHAR(64) NOT NULL DEFAULT 'UTC',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL -- Auto-purging index (NOW() + 14 days after last date)
);

-- Ensure newer columns exist if upgrading an older table
ALTER TABLE events ADD COLUMN IF NOT EXISTS duration_minutes INT NOT NULL DEFAULT 30;
ALTER TABLE events ADD COLUMN IF NOT EXISTS location_type VARCHAR(16);
ALTER TABLE events ADD COLUMN IF NOT EXISTS location_detail VARCHAR(120);
ALTER TABLE events ADD COLUMN IF NOT EXISTS respond_by TIMESTAMPTZ;
ALTER TABLE events ADD COLUMN IF NOT EXISTS expected_participants INT;

-- Index for TTL automatic cleanup
CREATE INDEX IF NOT EXISTS idx_events_expires_at ON events (expires_at);

-- 2. Responses Table
CREATE TABLE IF NOT EXISTS responses (
  id VARCHAR(36) PRIMARY KEY,
  event_id VARCHAR(16) NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_name VARCHAR(100) NOT NULL,
  availability JSONB NOT NULL, -- Omit 0-weight slots to save database storage!
  format_vote VARCHAR(16),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE responses ADD COLUMN IF NOT EXISTS format_vote VARCHAR(16);

CREATE INDEX IF NOT EXISTS idx_responses_event_id ON responses (event_id);

-- 3. Row Level Security (Zero-friction link-based access; works with both service_role/secret and anon/publishable keys)
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE responses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public events read" ON events;
CREATE POLICY "Public events read" ON events FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public events insert" ON events;
CREATE POLICY "Public events insert" ON events FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public events update" ON events;
CREATE POLICY "Public events update" ON events FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public expired events cleanup" ON events;
CREATE POLICY "Public expired events cleanup" ON events FOR DELETE USING (expires_at < NOW());

DROP POLICY IF EXISTS "Public responses read" ON responses;
CREATE POLICY "Public responses read" ON responses FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public responses insert" ON responses;
CREATE POLICY "Public responses insert" ON responses FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public responses update" ON responses;
CREATE POLICY "Public responses update" ON responses FOR UPDATE USING (true) WITH CHECK (true);

-- 4. Automatic TTL Expired Data Purge Procedure (Run via pg_cron or lazy API execution)
CREATE OR REPLACE FUNCTION purge_expired_events() RETURNS void AS $$
BEGIN
  DELETE FROM events WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;
