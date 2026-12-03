-- YouTube channels whose new uploads are added to the video gallery automatically.
-- A scheduled job reads each channel's public feed (its latest 15 videos) every 15 minutes.
CREATE TABLE IF NOT EXISTS youtube_channels (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  channel_id       TEXT NOT NULL UNIQUE,            -- "UC" + 22 characters
  title            TEXT NOT NULL DEFAULT '',        -- channel name, from the feed
  url              TEXT NOT NULL DEFAULT '',        -- the link the admin pasted, e.g. https://www.youtube.com/@aisgef
  category_id      INTEGER REFERENCES video_categories(id) ON DELETE SET NULL,  -- category for its new videos
  last_checked_at  TEXT,                            -- last time the feed was read (UTC)
  last_error       TEXT NOT NULL DEFAULT '',        -- why the last check failed; empty = it worked
  last_added       INTEGER NOT NULL DEFAULT 0,      -- videos added by the last check
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by       TEXT NOT NULL DEFAULT ''
);

-- Which channel a video came from; NULL = added by hand.
ALTER TABLE videos ADD COLUMN channel_id INTEGER;

-- Videos an admin removed from the website: the channel check must not add them again.
CREATE TABLE IF NOT EXISTS video_skips (
  youtube_id  TEXT PRIMARY KEY,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
