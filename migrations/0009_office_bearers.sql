-- Phase 4.5: National Executive. One table for the people who lead the federation, and later
-- (Phase 4.6) the office bearers of each affiliate organisation: org_id NULL = AISGEF National Executive.
CREATE TABLE IF NOT EXISTS office_bearers (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  org_id        INTEGER,                         -- NULL = National Executive; set in Phase 4.6
  name_en       TEXT NOT NULL,
  name_hi       TEXT NOT NULL DEFAULT '',        -- empty = show the English name
  post_en       TEXT NOT NULL DEFAULT '',        -- "General Secretary", "Member"
  post_hi       TEXT NOT NULL DEFAULT '',
  state         TEXT NOT NULL DEFAULT '',        -- code from src/data/states.ts, '' = not shown
  photo_key     TEXT NOT NULL DEFAULT '',        -- R2 key under people/, '' = no photo
  photo_width   INTEGER,
  photo_height  INTEGER,
  sort_order    INTEGER NOT NULL DEFAULT 0,      -- lower first
  published     INTEGER NOT NULL DEFAULT 1,      -- 0 = hidden from visitors
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by    TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS office_bearers_order ON office_bearers (org_id, published, sort_order, id);
