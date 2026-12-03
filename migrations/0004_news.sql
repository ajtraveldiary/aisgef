-- Phase 4.1: news articles, written in the admin panel.
-- Same bilingual pattern as pages: empty Hindi fields fall back to English.
CREATE TABLE IF NOT EXISTS news (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  slug          TEXT NOT NULL UNIQUE,            -- /news/<slug> and /hi/news/<slug>; fixed once created
  news_date     TEXT NOT NULL,                   -- date shown on the article, YYYY-MM-DD (India time)
  title_en      TEXT NOT NULL,
  title_hi      TEXT NOT NULL DEFAULT '',
  summary_en    TEXT NOT NULL DEFAULT '',        -- one or two sentences for lists and link previews
  summary_hi    TEXT NOT NULL DEFAULT '',
  body_en       TEXT NOT NULL DEFAULT '',        -- sanitised HTML from the editor
  body_hi       TEXT NOT NULL DEFAULT '',
  cover_key     TEXT NOT NULL DEFAULT '',        -- R2 key under news/, '' = no cover image
  cover_width   INTEGER,
  cover_height  INTEGER,
  cover_alt_en  TEXT NOT NULL DEFAULT '',        -- describes the photo for screen readers
  cover_alt_hi  TEXT NOT NULL DEFAULT '',
  published     INTEGER NOT NULL DEFAULT 0,      -- 0 = draft, hidden from visitors
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by    TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS news_public_order ON news (published, news_date DESC, id DESC);
