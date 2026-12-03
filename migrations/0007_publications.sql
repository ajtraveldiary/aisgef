-- Phase 4.4: publications. Each one is a PDF in R2 with a cover image, read on the site in a book reader.
-- Same bilingual pattern as the other content: empty Hindi fields fall back to English.
CREATE TABLE IF NOT EXISTS publications (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  slug            TEXT NOT NULL UNIQUE,           -- /publications/<slug> and /hi/publications/<slug>; fixed once created
  pub_date        TEXT NOT NULL,                  -- date of publication, YYYY-MM-DD; newest first
  title_en        TEXT NOT NULL,
  title_hi        TEXT NOT NULL DEFAULT '',
  description_en  TEXT NOT NULL DEFAULT '',       -- plain text, a few sentences
  description_hi  TEXT NOT NULL DEFAULT '',
  doc_lang        TEXT NOT NULL DEFAULT 'en',     -- language of the document itself: en, hi or both
  pdf_key         TEXT NOT NULL DEFAULT '',       -- R2 key under publications/, '' = no PDF yet
  pdf_bytes       INTEGER NOT NULL DEFAULT 0,
  page_count      INTEGER NOT NULL DEFAULT 0,
  cover_key       TEXT NOT NULL DEFAULT '',       -- R2 key of the cover image, '' = none
  cover_width     INTEGER,
  cover_height    INTEGER,
  cover_custom    INTEGER NOT NULL DEFAULT 0,     -- 1 = uploaded by an admin, 0 = made from page 1 of the PDF
  allow_download  INTEGER NOT NULL DEFAULT 1,     -- show a "Download PDF" button
  published       INTEGER NOT NULL DEFAULT 0,     -- 0 = draft; visitors also never see one without a PDF
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by      TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS publications_public_order ON publications (published, pub_date DESC, id DESC);
