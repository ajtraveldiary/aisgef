-- Events: rallies, strikes, conferences and meetings, by the federation or an affiliate organisation.
-- Shown on /events (upcoming, then past), on the homepage and on the organisation's page.
-- The homepage hero's poster shows the featured event; once it has passed, the next upcoming event.
-- Replaces the "Next action" fields of the homepage campaign (those columns stay, unused).
CREATE TABLE IF NOT EXISTS events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  event_date  TEXT NOT NULL,                 -- first day, YYYY-MM-DD (India time)
  end_date    TEXT NOT NULL DEFAULT '',      -- last day of a multi-day event; '' = one day
  start_time  TEXT NOT NULL DEFAULT '',      -- HH:MM, 24-hour; '' = not given
  title_en    TEXT NOT NULL,
  title_hi    TEXT NOT NULL DEFAULT '',
  place_en    TEXT NOT NULL DEFAULT '',      -- venue and town, e.g. "Ramlila Maidan, New Delhi"
  place_hi    TEXT NOT NULL DEFAULT '',
  about_en    TEXT NOT NULL DEFAULT '',      -- a few plain-text sentences; blank lines start paragraphs
  about_hi    TEXT NOT NULL DEFAULT '',
  link        TEXT NOT NULL DEFAULT '',      -- optional: a page of this site (/news/...) or a full web address
  org_id      INTEGER,                       -- affiliate organisation; NULL = AISGEF itself
  featured    INTEGER NOT NULL DEFAULT 0,    -- 1 = shown in the homepage hero (one event at a time)
  published   INTEGER NOT NULL DEFAULT 0,    -- 0 = draft, hidden from visitors
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by  TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS events_by_date ON events (published, event_date);
CREATE INDEX IF NOT EXISTS events_by_org ON events (org_id, published, event_date);

-- Carry the campaign's current next action over as the featured event.
INSERT INTO events (event_date, title_en, title_hi, link, featured, published, updated_by)
SELECT action_date, action_en, action_hi, action_link, 1, 1, updated_by
  FROM campaign
 WHERE id = 1 AND action_date != '' AND TRIM(action_en) != '';
