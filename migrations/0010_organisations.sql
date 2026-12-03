-- Phase 4.6: affiliate organisations. Each belongs to one state / union territory (codes in src/data/states.ts).
CREATE TABLE IF NOT EXISTS organisations (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  slug         TEXT NOT NULL UNIQUE,              -- /affiliates/<state>/<slug>; fixed once created
  state        TEXT NOT NULL,
  short_name   TEXT NOT NULL,                     -- "FSETO": the same in both languages
  name_en      TEXT NOT NULL,                     -- full name
  name_hi      TEXT NOT NULL DEFAULT '',          -- empty = show the English name
  about_en     TEXT NOT NULL DEFAULT '',          -- plain text, paragraphs separated by blank lines
  about_hi     TEXT NOT NULL DEFAULT '',
  founded      TEXT NOT NULL DEFAULT '',          -- year, e.g. "1975"
  logo_key     TEXT NOT NULL DEFAULT '',          -- R2 key under orgs/
  logo_width   INTEGER,
  logo_height  INTEGER,
  address      TEXT NOT NULL DEFAULT '',          -- several lines, any language
  phone        TEXT NOT NULL DEFAULT '',
  email        TEXT NOT NULL DEFAULT '',
  website      TEXT NOT NULL DEFAULT '',          -- full https:// addresses
  facebook     TEXT NOT NULL DEFAULT '',
  instagram    TEXT NOT NULL DEFAULT '',
  x            TEXT NOT NULL DEFAULT '',
  youtube      TEXT NOT NULL DEFAULT '',
  published    INTEGER NOT NULL DEFAULT 0,        -- 0 = draft, hidden from visitors and the menu
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by   TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS organisations_by_state ON organisations (state, published, short_name);

-- Publications and news can belong to an organisation (NULL = the federation's own).
ALTER TABLE publications ADD COLUMN org_id INTEGER;
ALTER TABLE news ADD COLUMN org_id INTEGER;
CREATE INDEX IF NOT EXISTS publications_by_org ON publications (org_id, published, pub_date DESC);
CREATE INDEX IF NOT EXISTS news_by_org ON news (org_id, published, news_date DESC);
