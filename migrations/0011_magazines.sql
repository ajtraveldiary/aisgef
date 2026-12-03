-- Magazines: one magazine (e.g. "Sangharsh Patrika") with its monthly issues.
-- Each issue is a row in `publications` with magazine_id set, so it reuses the PDF upload, cover and book reader.
CREATE TABLE IF NOT EXISTS magazines (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  slug            TEXT NOT NULL UNIQUE,            -- /magazines/<slug>; fixed once created
  title_en        TEXT NOT NULL,
  title_hi        TEXT NOT NULL DEFAULT '',        -- empty = show the English title
  description_en  TEXT NOT NULL DEFAULT '',
  description_hi  TEXT NOT NULL DEFAULT '',
  doc_lang        TEXT NOT NULL DEFAULT 'en',      -- usual language of its issues: en, hi or both
  state           TEXT NOT NULL DEFAULT 'national',
  org_id          INTEGER,                         -- affiliate organisation that publishes it; NULL = AISGEF
  allow_download  INTEGER NOT NULL DEFAULT 1,      -- default for new issues
  published       INTEGER NOT NULL DEFAULT 0,      -- 0 = draft: the magazine and all its issues are hidden
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by      TEXT NOT NULL DEFAULT ''
);

ALTER TABLE publications ADD COLUMN magazine_id INTEGER;      -- NULL = a one-off publication
ALTER TABLE publications ADD COLUMN issue_month TEXT NOT NULL DEFAULT '';  -- 'YYYY-MM' for an issue
ALTER TABLE publications ADD COLUMN issue_key TEXT NOT NULL DEFAULT '';    -- address of the issue: '2026-12', or '2026-12-2' for a second one that month

CREATE UNIQUE INDEX IF NOT EXISTS publications_issue_key ON publications (magazine_id, issue_key) WHERE magazine_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS publications_by_magazine ON publications (magazine_id, published, issue_month DESC);
