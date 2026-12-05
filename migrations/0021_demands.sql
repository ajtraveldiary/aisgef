-- Our demands: one page per demand of the federation (/demands/<slug> and /hi/demands/<slug>),
-- listed in order on /demands. Written in Admin → Demands. Empty Hindi fields fall back to English.
CREATE TABLE IF NOT EXISTS demands (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,              -- fixed once created
  sort_order  INTEGER NOT NULL DEFAULT 0,        -- the demand's number on the list: 1 comes first
  title_en    TEXT NOT NULL,                     -- the demand itself, e.g. "Restore the Old Pension Scheme"
  title_hi    TEXT NOT NULL DEFAULT '',
  summary_en  TEXT NOT NULL DEFAULT '',          -- two or three sentences for the list and link previews
  summary_hi  TEXT NOT NULL DEFAULT '',
  body_en     TEXT NOT NULL DEFAULT '',          -- sanitised HTML from the editor: why, and what exactly we ask
  body_hi     TEXT NOT NULL DEFAULT '',
  published   INTEGER NOT NULL DEFAULT 0,        -- 0 = draft, hidden from visitors
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by  TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS demands_public_order ON demands (published, sort_order, id);
