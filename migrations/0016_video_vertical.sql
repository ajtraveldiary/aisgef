-- Which videos are vertical (9:16): YouTube Shorts, and longer videos filmed upright.
-- The homepage keeps its large player for wide videos and shows vertical ones as a row of tall cards.
-- NULL = not known yet: the scheduled job (src/worker.ts) checks these a few at a time.
-- An admin can correct it on the video's edit page.
ALTER TABLE videos ADD COLUMN is_vertical INTEGER;
