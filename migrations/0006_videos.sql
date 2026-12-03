-- Phase 4.3: video gallery. Videos stay on YouTube; the site stores the YouTube ID and its own
-- bilingual title and description. Same bilingual pattern as news: empty Hindi falls back to English.
CREATE TABLE IF NOT EXISTS video_categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,              -- /videos?category=<slug>; fixed once created
  name_en     TEXT NOT NULL,
  name_hi     TEXT NOT NULL DEFAULT '',
  sort_order  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS videos (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  youtube_id      TEXT NOT NULL UNIQUE,          -- the 11-character ID from the YouTube link
  video_date      TEXT NOT NULL,                 -- date of the event or upload, YYYY-MM-DD
  title_en        TEXT NOT NULL,
  title_hi        TEXT NOT NULL DEFAULT '',
  description_en  TEXT NOT NULL DEFAULT '',      -- plain text, a few sentences
  description_hi  TEXT NOT NULL DEFAULT '',
  category_id     INTEGER REFERENCES video_categories(id) ON DELETE SET NULL,
  has_maxres      INTEGER NOT NULL DEFAULT 0,    -- 1 = YouTube has a 1280 px thumbnail for it
  published       INTEGER NOT NULL DEFAULT 0,    -- 0 = draft, hidden from visitors
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by      TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS videos_public_order ON videos (published, video_date DESC, id DESC);
CREATE INDEX IF NOT EXISTS videos_by_category ON videos (category_id, published, video_date DESC);
