-- Phase 4.2: photo gallery. An album holds many photos; both are edited in the admin panel.
-- Same bilingual pattern as pages and news: empty Hindi fields fall back to English.
CREATE TABLE IF NOT EXISTS albums (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  slug            TEXT NOT NULL UNIQUE,           -- /gallery/<slug> and /hi/gallery/<slug>; fixed once created
  album_date      TEXT NOT NULL,                  -- date of the event, YYYY-MM-DD
  title_en        TEXT NOT NULL,
  title_hi        TEXT NOT NULL DEFAULT '',
  description_en  TEXT NOT NULL DEFAULT '',       -- plain text, a few sentences
  description_hi  TEXT NOT NULL DEFAULT '',
  cover_photo_id  INTEGER,                        -- NULL = use the first photo
  published       INTEGER NOT NULL DEFAULT 0,     -- 0 = draft, hidden from visitors
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by      TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS photos (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  album_id    INTEGER NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  image_key   TEXT NOT NULL,                      -- R2 key of the full-size photo (max 2048 px)
  thumb_key   TEXT NOT NULL,                      -- R2 key of the small version for grids (max 640 px)
  width       INTEGER,
  height      INTEGER,
  caption_en  TEXT NOT NULL DEFAULT '',
  caption_hi  TEXT NOT NULL DEFAULT '',
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS photos_by_album ON photos (album_id, sort_order, id);
CREATE INDEX IF NOT EXISTS albums_public_order ON albums (published, album_date DESC, id DESC);
