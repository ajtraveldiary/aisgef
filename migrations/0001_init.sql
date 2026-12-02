-- Phase 0: minimal table so the database wiring can be tested.
-- Content tables (news, albums, photos, videos, publications, pages) arrive in later phases.
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT OR IGNORE INTO settings (key, value) VALUES ('site_name', 'AISGEF');
