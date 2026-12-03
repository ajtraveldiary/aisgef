-- Each state organisation has its own publications. 'national' = the federation's own (all-India) ones.
-- Codes are listed in src/data/states.ts.
ALTER TABLE publications ADD COLUMN state TEXT NOT NULL DEFAULT 'national';

CREATE INDEX IF NOT EXISTS publications_by_state ON publications (state, published, pub_date DESC, id DESC);
