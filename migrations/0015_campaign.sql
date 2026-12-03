-- The current campaign at the top of the homepage: one row, edited in Admin → Homepage campaign.
-- Replaces the sample text that was built into the homepage (src/data/sample-home.ts).
CREATE TABLE IF NOT EXISTS campaign (
  id           INTEGER PRIMARY KEY CHECK (id = 1),
  headline_en  TEXT NOT NULL DEFAULT '',   -- the big placard line
  headline_hi  TEXT NOT NULL DEFAULT '',   -- empty = English only
  text_en      TEXT NOT NULL DEFAULT '',   -- one or two sentences under the headline
  text_hi      TEXT NOT NULL DEFAULT '',
  action_date  TEXT NOT NULL DEFAULT '',   -- YYYY-MM-DD; the "Next action" box hides itself once this date has passed
  action_en    TEXT NOT NULL DEFAULT '',   -- what happens on that date, and where
  action_hi    TEXT NOT NULL DEFAULT '',
  action_link  TEXT NOT NULL DEFAULT '',   -- optional: a page on this site (/news/...) or a full web address
  demands_en   TEXT NOT NULL DEFAULT '',   -- charter of demands, one per line
  demands_hi   TEXT NOT NULL DEFAULT '',   -- same number of lines, or empty = English list
  updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by   TEXT NOT NULL DEFAULT ''
);

-- Starting content: the 12 December rally the affiliates' news reports are mobilising for.
INSERT OR IGNORE INTO campaign (id, headline_en, headline_hi, text_en, text_hi, action_date, action_en, action_hi, demands_en, demands_hi) VALUES (
  1,
  'Restore the old pension scheme',
  'पुरानी पेंशन योजना बहाल करो',
  'State government employees across India want a guaranteed pension back. Join the Karmachari Aakrosh Rally at Ramlila Maidan, New Delhi, on 12 December.',
  'पूरे भारत के राज्य सरकारी कर्मचारी गारंटीशुदा पेंशन की वापसी चाहते हैं। 12 दिसंबर को रामलीला मैदान, नई दिल्ली में कर्मचारी आक्रोश रैली में शामिल हों।',
  '2026-12-12',
  'Karmachari Aakrosh Rally at Ramlila Maidan, New Delhi.',
  'रामलीला मैदान, नई दिल्ली में कर्मचारी आक्रोश रैली।',
  'Restore the old pension scheme for every employee.
Fill all vacant posts through regular recruitment.
Regularise contract and outsourced workers.
Release all pending dearness allowance arrears.
Set up the next pay commission on time.',
  'हर कर्मचारी के लिए पुरानी पेंशन योजना बहाल करो।
सभी रिक्त पदों को नियमित भर्ती से भरो।
संविदा और आउटसोर्स कर्मचारियों को नियमित करो।
महँगाई भत्ते का सारा बकाया जारी करो।
अगला वेतन आयोग समय पर गठित करो।'
);
