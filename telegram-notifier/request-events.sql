-- Phase 2A schema reference only. Runtime creates these tables only under the shadow flag.
-- No default epoch, cursor row, delivery table or migration.
CREATE TABLE IF NOT EXISTS request_event_shadow_scan (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    epoch TEXT NOT NULL,
    occurred_at TEXT NOT NULL,
    document_name TEXT NOT NULL DEFAULT '',
    lock_until INTEGER NOT NULL DEFAULT 0,
    lock_id TEXT
  );

CREATE TABLE IF NOT EXISTS request_event_shadow_outbox (
    event_name TEXT NOT NULL PRIMARY KEY,
    occurred_at TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('create', 'message', 'status'))
  );
