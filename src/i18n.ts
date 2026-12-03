export const languages = {
  en: 'English',
  hi: 'हिंदी',
} as const;

export type Lang = keyof typeof languages;

/** A piece of text in both languages. Hindi falls back to English when empty. */
export type Bilingual = { en: string; hi?: string };

export function pick(text: Bilingual, lang: Lang): string {
  return (lang === 'hi' && text.hi) || text.en;
}

export const ui = {
  en: {
    'org.name': "All India State Government Employees' Federation",
    'nav.home': 'Home',
    'nav.aisgef': 'AISGEF',
    'nav.about': 'About',
    'nav.nationalExecutive': 'National Executive',
    'nav.affiliates': 'Affiliate Organisations',
    'nav.history': 'History',
    'nav.news': 'News',
    'nav.gallery': 'Gallery',
    'nav.videos': 'Videos',
    'nav.publications': 'Publications',
    'nav.contact': 'Contact',
    'nav.menu': 'Menu',
    'nav.close': 'Close',
    'nav.main': 'Main',
    'skip': 'Skip to content',
    'home.next': 'Next action',
    'home.charter': 'Charter of demands',
    'home.readCharter': 'Read the charter of demands',
    'home.findState': 'Find your state organisation',
    'home.allNews': 'All news',
    'home.allPublications': 'All publications',
    'home.allVideos': 'All videos',
    'home.allAlbums': 'All albums',
    'pub.pages': 'pages',
    'pub.page1': '1 page',
    'aff.intro': 'The state organisations of government employees that together make up the federation.',
    'aff.empty': 'The list of affiliate organisations will be published here soon.',
    'aff.all': 'All affiliate organisations',
    'aff.inState': 'Affiliates in {state}',
    'aff.stateIntro': 'Organisations of state government employees in {state} that belong to AISGEF.',
    'aff.officeBearers': 'Office bearers',
    'aff.publications': 'Publications',
    'aff.news': 'News',
    'aff.contact': 'Contact',
    'aff.founded': 'Founded',
    'aff.address': 'Address',
    'aff.phone': 'Phone',
    'aff.email': 'Email',
    'aff.website': 'Website',
    'aff.follow': 'Follow',
    'aff.allFromState': 'All publications from {state}',
    'aff.others': 'Other affiliates in {state}',
    'aff.noHindi': 'This introduction is not yet available in Hindi.',
    'ne.intro': 'The office bearers and members elected to lead the federation.',
    'ne.empty': 'The list of National Executive members will be published here soon.',
    'pub.intro': 'Charters of demands, bulletins and booklets of the federation, to read online.',
    'pub.empty': 'No publications have been published yet.',
    'pub.more': 'More publications',
    'pub.pagination': 'Publication pages',
    'pub.newer': 'Newer publications',
    'pub.older': 'Older publications',
    'pub.filter': 'Published by',
    'pub.allStates': 'Everyone (all states and the federation)',
    'pub.show': 'Show',
    'pub.statePubs': 'Publications of {state}',
    'pub.moreFrom': 'More from {state}',
    'pub.read': 'Read',
    'pub.download': 'Download PDF',
    'pub.in.en': 'In English',
    'pub.in.hi': 'In Hindi',
    'pub.in.both': 'In English and Hindi',
    'pub.readHint': 'Opens a book reader: turn pages by dragging a corner, swiping or with the arrow keys.',
    'pub.noHindi': 'The description is not yet available in Hindi. The English version is shown.',
    'mag.heading': 'Magazines',
    'mag.others': 'Other publications',
    'mag.issues': '{n} issues',
    'mag.issue1': '1 issue',
    'mag.latest': 'Latest issue',
    'mag.latestShort': 'Latest: {month}',
    'mag.allIssues': 'All issues',
    'mag.earlier': 'Earlier issues',
    'mag.moreIssues': 'More issues',
    'reader.label': 'Book reader',
    'reader.close': 'Close',
    'reader.prev': 'Previous page',
    'reader.next': 'Next page',
    'reader.page': 'Page',
    'reader.of': 'of {n}',
    'reader.at': 'Page {a} of {n}',
    'reader.atSpread': 'Pages {a} and {b} of {n}',
    'reader.zoomIn': 'Zoom in',
    'reader.zoomOut': 'Zoom out',
    'reader.fullscreen': 'Full screen',
    'reader.exitFullscreen': 'Exit full screen',
    'reader.loading': 'Opening…',
    'reader.error': 'The publication could not be opened here.',
    'reader.openPdf': 'Open the PDF instead',
    'video.play': 'Play video',
    'footer.federation': 'Federation',
    'footer.readWatch': 'Read and watch',
    'page.updated': 'Last updated',
    'page.noHindi': 'This page is not yet available in Hindi. The English version is shown below.',
    'news.intro': 'Statements, reports and announcements from the federation.',
    'news.empty': 'No news has been published yet.',
    'news.more': 'More news',
    'news.noHindi': 'This article is not yet available in Hindi. The English version is shown below.',
    'news.pagination': 'News pages',
    'news.newer': 'Newer news',
    'news.older': 'Older news',
    'news.pageOf': 'Page {n} of {total}',
    'gallery.intro': 'Photos from the federation’s conventions, marches and events.',
    'gallery.empty': 'No albums have been published yet.',
    'gallery.photos': '{n} photos',
    'gallery.photo1': '1 photo',
    'gallery.more': 'More albums',
    'gallery.pagination': 'Album pages',
    'gallery.newer': 'Newer albums',
    'gallery.older': 'Older albums',
    'gallery.photoN': 'Photo {n}',
    'videos.intro': 'Speeches, protests and conventions of the federation, on video.',
    'videos.empty': 'No videos have been published yet.',
    'videos.categories': 'Video categories',
    'videos.all': 'All videos',
    'videos.onYouTube': 'Watch on YouTube',
    'videos.newTab': 'opens in a new tab',
    'videos.pagination': 'Video pages',
    'videos.newer': 'Newer videos',
    'videos.older': 'Older videos',
    'lb.close': 'Close',
    'lb.zoom': 'Zoom',
    'lb.prev': 'Previous photo',
    'lb.next': 'Next photo',
    'lb.error': 'The photo could not be loaded.',
    'nf.title': 'Page not found',
    'nf.text': "The page you're looking for doesn't exist or has moved.",
    'nf.home': 'Go to the homepage',
    'nf.contact': 'Contact the federation',
  },
  hi: {
    'org.name': 'अखिल भारतीय राज्य सरकारी कर्मचारी महासंघ',
    'nav.home': 'मुख्य पृष्ठ',
    'nav.aisgef': 'AISGEF',
    'nav.about': 'हमारे बारे में',
    'nav.nationalExecutive': 'राष्ट्रीय कार्यकारिणी',
    'nav.affiliates': 'संबद्ध संगठन',
    'nav.history': 'इतिहास',
    'nav.news': 'समाचार',
    'nav.gallery': 'फोटो गैलरी',
    'nav.videos': 'वीडियो',
    'nav.publications': 'प्रकाशन',
    'nav.contact': 'संपर्क',
    'nav.menu': 'मेनू',
    'nav.close': 'बंद करें',
    'nav.main': 'मुख्य',
    'skip': 'मुख्य सामग्री पर जाएँ',
    'home.next': 'अगला कार्यक्रम',
    'home.charter': 'माँग-पत्र',
    'home.readCharter': 'माँग-पत्र पढ़ें',
    'home.findState': 'अपना राज्य संगठन खोजें',
    'home.allNews': 'सभी समाचार',
    'home.allPublications': 'सभी प्रकाशन',
    'home.allVideos': 'सभी वीडियो',
    'home.allAlbums': 'सभी एल्बम',
    'pub.pages': 'पृष्ठ',
    'pub.page1': '1 पृष्ठ',
    'aff.intro': 'राज्य सरकारी कर्मचारियों के संगठन, जिनसे मिलकर महासंघ बना है।',
    'aff.empty': 'संबद्ध संगठनों की सूची जल्द ही यहाँ प्रकाशित की जाएगी।',
    'aff.all': 'सभी संबद्ध संगठन',
    'aff.inState': '{state} के संबद्ध संगठन',
    'aff.stateIntro': '{state} के राज्य सरकारी कर्मचारियों के संगठन, जो AISGEF से जुड़े हैं।',
    'aff.officeBearers': 'पदाधिकारी',
    'aff.publications': 'प्रकाशन',
    'aff.news': 'समाचार',
    'aff.contact': 'संपर्क',
    'aff.founded': 'स्थापना',
    'aff.address': 'पता',
    'aff.phone': 'फ़ोन',
    'aff.email': 'ईमेल',
    'aff.website': 'वेबसाइट',
    'aff.follow': 'फ़ॉलो करें',
    'aff.allFromState': '{state} के सभी प्रकाशन',
    'aff.others': '{state} के अन्य संबद्ध संगठन',
    'aff.noHindi': 'यह परिचय अभी हिंदी में उपलब्ध नहीं है।',
    'ne.intro': 'महासंघ का नेतृत्व करने के लिए चुने गए पदाधिकारी और सदस्य।',
    'ne.empty': 'राष्ट्रीय कार्यकारिणी के सदस्यों की सूची जल्द ही यहाँ प्रकाशित की जाएगी।',
    'pub.intro': 'महासंघ के माँग-पत्र, बुलेटिन और पुस्तिकाएँ, ऑनलाइन पढ़ने के लिए।',
    'pub.empty': 'अभी कोई प्रकाशन प्रकाशित नहीं हुआ है।',
    'pub.more': 'और प्रकाशन',
    'pub.pagination': 'प्रकाशन पृष्ठ',
    'pub.newer': 'नए प्रकाशन',
    'pub.older': 'पुराने प्रकाशन',
    'pub.filter': 'प्रकाशक',
    'pub.allStates': 'सभी (सभी राज्य और महासंघ)',
    'pub.show': 'दिखाएँ',
    'pub.statePubs': '{state} के प्रकाशन',
    'pub.moreFrom': '{state} से और',
    'pub.read': 'पढ़ें',
    'pub.download': 'PDF डाउनलोड करें',
    'pub.in.en': 'अंग्रेज़ी में',
    'pub.in.hi': 'हिंदी में',
    'pub.in.both': 'अंग्रेज़ी और हिंदी में',
    'pub.readHint': 'पुस्तक की तरह खुलता है: कोना खींचकर, स्वाइप करके या तीर वाली कुंजियों से पन्ने पलटें।',
    'pub.noHindi': 'विवरण अभी हिंदी में उपलब्ध नहीं है। अंग्रेज़ी संस्करण दिखाया गया है।',
    'mag.heading': 'पत्रिकाएँ',
    'mag.others': 'अन्य प्रकाशन',
    'mag.issues': '{n} अंक',
    'mag.issue1': '1 अंक',
    'mag.latest': 'नवीनतम अंक',
    'mag.latestShort': 'नवीनतम: {month}',
    'mag.allIssues': 'सभी अंक',
    'mag.earlier': 'पिछले अंक',
    'mag.moreIssues': 'और अंक',
    'reader.label': 'पुस्तक रीडर',
    'reader.close': 'बंद करें',
    'reader.prev': 'पिछला पृष्ठ',
    'reader.next': 'अगला पृष्ठ',
    'reader.page': 'पृष्ठ',
    'reader.of': '/ {n}',
    'reader.at': 'पृष्ठ {a} / {n}',
    'reader.atSpread': 'पृष्ठ {a} और {b} / {n}',
    'reader.zoomIn': 'बड़ा करें',
    'reader.zoomOut': 'छोटा करें',
    'reader.fullscreen': 'पूरी स्क्रीन',
    'reader.exitFullscreen': 'पूरी स्क्रीन से बाहर',
    'reader.loading': 'खुल रहा है…',
    'reader.error': 'यह प्रकाशन यहाँ नहीं खुल सका।',
    'reader.openPdf': 'इसके बजाय PDF खोलें',
    'video.play': 'वीडियो चलाएँ',
    'footer.federation': 'महासंघ',
    'footer.readWatch': 'पढ़ें और देखें',
    'page.updated': 'अंतिम अपडेट',
    'page.noHindi': 'यह पृष्ठ अभी हिंदी में उपलब्ध नहीं है। नीचे अंग्रेज़ी संस्करण दिखाया गया है।',
    'news.intro': 'महासंघ के वक्तव्य, रिपोर्ट और घोषणाएँ।',
    'news.empty': 'अभी कोई समाचार प्रकाशित नहीं हुआ है।',
    'news.more': 'और समाचार',
    'news.noHindi': 'यह समाचार अभी हिंदी में उपलब्ध नहीं है। नीचे अंग्रेज़ी संस्करण दिखाया गया है।',
    'news.pagination': 'समाचार पृष्ठ',
    'news.newer': 'नए समाचार',
    'news.older': 'पुराने समाचार',
    'news.pageOf': 'पृष्ठ {n} / {total}',
    'gallery.intro': 'महासंघ के सम्मेलनों, मार्चों और कार्यक्रमों की तस्वीरें।',
    'gallery.empty': 'अभी कोई एल्बम प्रकाशित नहीं हुआ है।',
    'gallery.photos': '{n} फ़ोटो',
    'gallery.photo1': '1 फ़ोटो',
    'gallery.more': 'और एल्बम',
    'gallery.pagination': 'एल्बम पृष्ठ',
    'gallery.newer': 'नए एल्बम',
    'gallery.older': 'पुराने एल्बम',
    'gallery.photoN': 'फ़ोटो {n}',
    'videos.intro': 'महासंघ के भाषण, विरोध प्रदर्शन और सम्मेलन, वीडियो में।',
    'videos.empty': 'अभी कोई वीडियो प्रकाशित नहीं हुआ है।',
    'videos.categories': 'वीडियो श्रेणियाँ',
    'videos.all': 'सभी वीडियो',
    'videos.onYouTube': 'YouTube पर देखें',
    'videos.newTab': 'नए टैब में खुलता है',
    'videos.pagination': 'वीडियो पृष्ठ',
    'videos.newer': 'नए वीडियो',
    'videos.older': 'पुराने वीडियो',
    'lb.close': 'बंद करें',
    'lb.zoom': 'ज़ूम करें',
    'lb.prev': 'पिछली फ़ोटो',
    'lb.next': 'अगली फ़ोटो',
    'lb.error': 'फ़ोटो लोड नहीं हो सकी।',
    'nf.title': 'पृष्ठ नहीं मिला',
    'nf.text': 'आप जिस पृष्ठ को खोज रहे हैं वह मौजूद नहीं है या हटा दिया गया है।',
    'nf.home': 'मुख्य पृष्ठ पर जाएँ',
    'nf.contact': 'महासंघ से संपर्क करें',
  },
} as const;

export type UiKey = keyof (typeof ui)['en'];

export function t(lang: Lang, key: UiKey): string {
  return ui[lang][key] ?? ui.en[key];
}

/** Language of a URL: anything under /hi is Hindi. */
export function langFromUrl(url: URL): Lang {
  return url.pathname === '/hi' || url.pathname.startsWith('/hi/') ? 'hi' : 'en';
}

/** Path for a page in the given language, e.g. ('hi', '/news') -> '/hi/news'. */
export function localize(lang: Lang, path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (lang === 'en') return clean;
  return clean === '/' ? '/hi/' : `/hi${clean}`;
}

/** The same page in the other language. */
export function otherLangPath(url: URL): { lang: Lang; href: string } {
  const current = langFromUrl(url);
  const base = current === 'hi' ? url.pathname.replace(/^\/hi(?=\/|$)/, '') || '/' : url.pathname;
  const target: Lang = current === 'hi' ? 'en' : 'hi';
  return { lang: target, href: localize(target, base) };
}

/** Path without the /hi prefix, for hreflang alternates. */
export function basePath(url: URL): string {
  return url.pathname.replace(/^\/hi(?=\/|$)/, '') || '/';
}

export function formatDate(iso: string, lang: Lang, month: 'short' | 'long' = 'short'): string {
  return new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    // Hindi short months use the ॰ abbreviation mark ("दिस॰"), so always spell them out.
    month: lang === 'hi' ? 'long' : month,
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(iso));
}

export type NavItem = {
  key: UiKey;
  path: string;
  children?: NavItem[];
  /** Filled from the database: states, then each state's organisations. */
  affiliates?: boolean;
};

/** The AISGEF section: its pages share a side menu. */
export const aisgefSection: NavItem[] = [
  { key: 'nav.about', path: '/about' },
  { key: 'nav.history', path: '/history' },
  { key: 'nav.nationalExecutive', path: '/national-executive' },
];

/** Main menu. An item with children opens a dropdown on wide screens; on phones the children are listed under it. */
export const navItems: NavItem[] = [
  { key: 'nav.home', path: '/' },
  { key: 'nav.aisgef', path: '/about', children: aisgefSection },
  { key: 'nav.affiliates', path: '/affiliates', affiliates: true },
  { key: 'nav.news', path: '/news' },
  { key: 'nav.gallery', path: '/gallery' },
  { key: 'nav.videos', path: '/videos' },
  { key: 'nav.publications', path: '/publications' },
  { key: 'nav.contact', path: '/contact' },
];
