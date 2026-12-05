-- An optional photograph for the homepage campaign hero, shown in red behind the next-action poster.
-- Uploaded in Admin → Homepage campaign; stored in R2 under campaign/. '' = no photo (the hero is plain red).
ALTER TABLE campaign ADD COLUMN photo_key TEXT NOT NULL DEFAULT '';
ALTER TABLE campaign ADD COLUMN photo_width INTEGER;
ALTER TABLE campaign ADD COLUMN photo_height INTEGER;
