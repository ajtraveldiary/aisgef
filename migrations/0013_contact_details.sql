-- Contact details of the federation's central office: one row, edited in Admin → Contact details,
-- shown on /contact and in the footer. There is no contact form.
CREATE TABLE IF NOT EXISTS contact_details (
  id          INTEGER PRIMARY KEY CHECK (id = 1),
  address_en  TEXT NOT NULL DEFAULT '',   -- postal address, several lines
  address_hi  TEXT NOT NULL DEFAULT '',   -- empty = show the English address
  phone       TEXT NOT NULL DEFAULT '',   -- one or more numbers, separated by commas
  whatsapp    TEXT NOT NULL DEFAULT '',   -- one number, with country code
  email       TEXT NOT NULL DEFAULT '',   -- one or more addresses, separated by commas
  hours_en    TEXT NOT NULL DEFAULT '',   -- office hours, e.g. "Monday to Saturday, 10 am to 5 pm"
  hours_hi    TEXT NOT NULL DEFAULT '',
  map_url     TEXT NOT NULL DEFAULT '',   -- link to the office on Google Maps
  facebook    TEXT NOT NULL DEFAULT '',
  instagram   TEXT NOT NULL DEFAULT '',
  x           TEXT NOT NULL DEFAULT '',
  youtube     TEXT NOT NULL DEFAULT '',
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by  TEXT NOT NULL DEFAULT ''
);
INSERT OR IGNORE INTO contact_details (id) VALUES (1);

-- The Contact page now shows these details itself; drop the placeholder text if nobody has edited it.
UPDATE pages SET body_en = '', body_hi = '' WHERE slug = 'contact' AND updated_by = '';
