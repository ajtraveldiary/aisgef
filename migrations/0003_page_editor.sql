-- Phase 3: record which admin last saved each page.
ALTER TABLE pages ADD COLUMN updated_by TEXT NOT NULL DEFAULT '';
