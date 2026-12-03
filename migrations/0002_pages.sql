-- Phase 2: static pages (About, History, Contact, …), editable from the admin panel in Phase 3.
-- Every text field has an English and a Hindi version. Empty Hindi falls back to English.
-- Bodies are HTML; the admin editor sanitises them before saving.
CREATE TABLE IF NOT EXISTS pages (
  slug        TEXT PRIMARY KEY,               -- URL path segment, e.g. 'about' -> /about and /hi/about
  title_en    TEXT NOT NULL,
  title_hi    TEXT NOT NULL DEFAULT '',
  intro_en    TEXT NOT NULL DEFAULT '',       -- one or two sentences shown under the title
  intro_hi    TEXT NOT NULL DEFAULT '',
  body_en     TEXT NOT NULL DEFAULT '',
  body_hi     TEXT NOT NULL DEFAULT '',
  menu_order  INTEGER NOT NULL DEFAULT 0,     -- order in the "Federation" section links
  published   INTEGER NOT NULL DEFAULT 1,     -- 0 = draft, hidden from visitors
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- PLACEHOLDER CONTENT. Facts about the federation (founding, leaders, address) are
-- deliberately left out; admins replace this text once the admin panel exists.
INSERT OR IGNORE INTO pages (slug, title_en, title_hi, intro_en, intro_hi, body_en, body_hi, menu_order) VALUES
(
  'about',
  'About the federation',
  'महासंघ के बारे में',
  'AISGEF brings together the state government employees'' organisations of every state of India.',
  'एआईएसजीईएफ भारत के हर राज्य के राज्य सरकारी कर्मचारी संगठनों को एक साथ लाता है।',
  '<h2>Who we are</h2><p>The All India State Government Employees'' Federation is the national federation of organisations that represent state government employees. Each affiliated organisation works in its own state; the federation brings their demands and actions together at the national level.</p><h2>What we stand for</h2><ul><li>A guaranteed pension for every employee</li><li>Regular recruitment to fill vacant posts</li><li>Regularisation of contract and outsourced workers</li><li>Fair pay and timely pay revision</li><li>Strong public services for the people</li></ul><h2>How the federation is organised</h2><p class="placeholder">Placeholder: describe the national conference, the national executive, office bearers and how state organisations affiliate.</p><h2>Affiliated organisations</h2><p class="placeholder">Placeholder: list of affiliated organisations by state.</p>',
  '<h2>हम कौन हैं</h2><p>अखिल भारतीय राज्य सरकारी कर्मचारी महासंघ राज्य सरकारी कर्मचारियों का प्रतिनिधित्व करने वाले संगठनों का राष्ट्रीय महासंघ है। हर संबद्ध संगठन अपने राज्य में काम करता है; महासंघ उनकी माँगों और कार्यक्रमों को राष्ट्रीय स्तर पर एकजुट करता है।</p><h2>हमारी माँगें</h2><ul><li>हर कर्मचारी के लिए गारंटीशुदा पेंशन</li><li>रिक्त पदों पर नियमित भर्ती</li><li>संविदा और आउटसोर्स कर्मचारियों का नियमितीकरण</li><li>उचित वेतन और समय पर वेतन संशोधन</li><li>जनता के लिए मज़बूत सार्वजनिक सेवाएँ</li></ul><h2>महासंघ का संगठन</h2><p class="placeholder">अस्थायी पाठ: राष्ट्रीय सम्मेलन, राष्ट्रीय कार्यकारिणी, पदाधिकारी और राज्य संगठनों की संबद्धता का विवरण।</p><h2>संबद्ध संगठन</h2><p class="placeholder">अस्थायी पाठ: राज्यवार संबद्ध संगठनों की सूची।</p>',
  1
),
(
  'history',
  'Our history',
  'हमारा इतिहास',
  'The story of the federation: how it began, its conferences and its struggles.',
  'महासंघ की कहानी: इसकी शुरुआत, इसके सम्मेलन और इसके संघर्ष।',
  '<p class="placeholder">Placeholder: the federation''s history will be published here. Suggested sections: founding, national conferences, major struggles and achievements, and leaders of the movement.</p>',
  '<p class="placeholder">अस्थायी पाठ: महासंघ का इतिहास यहाँ प्रकाशित होगा। सुझाए गए खंड: स्थापना, राष्ट्रीय सम्मेलन, प्रमुख संघर्ष और उपलब्धियाँ, और आंदोलन के नेता।</p>',
  2
),
(
  'contact',
  'Contact us',
  'संपर्क करें',
  'Write to the federation''s central office, or contact the organisation in your state.',
  'महासंघ के केंद्रीय कार्यालय को लिखें, या अपने राज्य के संगठन से संपर्क करें।',
  '<h2>Central office</h2><p class="placeholder">Placeholder: postal address, phone number and email of the central office.</p><h2>State organisations</h2><p>Members should first contact the affiliated organisation in their own state. <a href="/about">See the list of affiliated organisations</a>.</p>',
  '<h2>केंद्रीय कार्यालय</h2><p class="placeholder">अस्थायी पाठ: केंद्रीय कार्यालय का डाक पता, फ़ोन नंबर और ईमेल।</p><h2>राज्य संगठन</h2><p>सदस्य पहले अपने राज्य के संबद्ध संगठन से संपर्क करें। <a href="/hi/about">संबद्ध संगठनों की सूची देखें</a>।</p>',
  3
);
