/**
 * SAMPLE CONTENT for the homepage layout.
 * Everything here is placeholder text and will be replaced by content
 * from the D1 database once the admin panel exists (Phases 3–4).
 */
import type { Bilingual } from '../i18n';

export const campaign = {
  headline: { en: 'Restore the old pension scheme', hi: 'पुरानी पेंशन योजना बहाल करो' } as Bilingual,
  text: {
    en: 'State government employees across India want a guaranteed pension back. Join the nationwide protest day at your district headquarters.',
    hi: 'पूरे भारत के राज्य सरकारी कर्मचारी गारंटीशुदा पेंशन की वापसी चाहते हैं। अपने ज़िला मुख्यालय पर राष्ट्रव्यापी विरोध दिवस में शामिल हों।',
  } as Bilingual,
  nextAction: {
    date: '2026-12-16',
    text: {
      en: 'Nationwide protest day at every district headquarters, 11 am.',
      hi: 'हर ज़िला मुख्यालय पर राष्ट्रव्यापी विरोध दिवस, सुबह 11 बजे।',
    } as Bilingual,
  },
};

export const demands: Bilingual[] = [
  { en: 'Restore the old pension scheme for every employee.', hi: 'हर कर्मचारी के लिए पुरानी पेंशन योजना बहाल करो।' },
  { en: 'Fill all vacant posts through regular recruitment.', hi: 'सभी रिक्त पदों को नियमित भर्ती से भरो।' },
  { en: 'Regularise contract and outsourced workers.', hi: 'संविदा और आउटसोर्स कर्मचारियों को नियमित करो।' },
  { en: 'Release all pending dearness allowance arrears.', hi: 'महँगाई भत्ते का सारा बकाया जारी करो।' },
  { en: 'Set up the next pay commission on time.', hi: 'अगला वेतन आयोग समय पर गठित करो।' },
];

export type NewsItem = { slug: string; date: string; title: Bilingual };

export const news: NewsItem[] = [
  { slug: 'national-executive-protest-day', date: '2026-11-28', title: { en: 'National executive meets and sets 16 December as protest day', hi: 'राष्ट्रीय कार्यकारिणी की बैठक, 16 दिसंबर को विरोध दिवस तय' } },
  { slug: 'memorandum-vacant-posts', date: '2026-11-21', title: { en: 'Memorandum on vacant posts sent to every state chief secretary', hi: 'रिक्त पदों पर ज्ञापन सभी राज्यों के मुख्य सचिवों को भेजा गया' } },
  { slug: 'solidarity-contract-workers', date: '2026-11-12', title: { en: 'Solidarity with contract workers on strike for regularisation', hi: 'नियमितीकरण के लिए हड़ताल कर रहे संविदा कर्मचारियों के साथ एकजुटता' } },
  { slug: 'statement-new-pension-rules', date: '2026-11-03', title: { en: 'Federation statement on the new pension rules', hi: 'नए पेंशन नियमों पर महासंघ का वक्तव्य' } },
];

export type Publication = {
  slug: string;
  title: Bilingual;
  coverTitle: Bilingual;
  coverNote: Bilingual;
  pages: number;
  coverStyle: 'red' | 'black' | 'white';
  /** Language the document itself is written in. */
  docLang: 'en' | 'hi';
};

export const publications: Publication[] = [
  { slug: 'charter-of-demands-2026', title: { en: 'Charter of demands 2026', hi: 'माँग-पत्र 2026' }, coverTitle: { en: 'Charter of demands', hi: 'माँग-पत्र' }, coverNote: { en: '2026', hi: '2026' }, pages: 24, coverStyle: 'red', docLang: 'en' },
  { slug: 'bulletin-2026-11', title: { en: 'Federation bulletin, November 2026', hi: 'महासंघ बुलेटिन, नवंबर 2026' }, coverTitle: { en: 'Federation bulletin', hi: 'महासंघ बुलेटिन' }, coverNote: { en: 'November 2026', hi: 'नवंबर 2026' }, pages: 16, coverStyle: 'black', docLang: 'en' },
  { slug: 'pension-guide', title: { en: 'Pension: a guide for employees', hi: 'पेंशन: कर्मचारियों के लिए मार्गदर्शिका' }, coverTitle: { en: 'पेंशन मार्गदर्शिका' }, coverNote: { en: 'In Hindi', hi: 'हिंदी में' }, pages: 32, coverStyle: 'white', docLang: 'hi' },
];

export type Video = { youtubeId: string; title: Bilingual };

export const videos: Video[] = [
  { youtubeId: 'sample-1', title: { en: "General secretary's address to the national convention", hi: 'राष्ट्रीय सम्मेलन में महासचिव का संबोधन' } },
  { youtubeId: 'sample-2', title: { en: 'Protest day in the states', hi: 'राज्यों में विरोध दिवस' } },
  { youtubeId: 'sample-3', title: { en: 'Why the old pension scheme matters', hi: 'पुरानी पेंशन योजना क्यों ज़रूरी है' } },
];

export const albums: { slug: string; title: Bilingual }[] = [
  { slug: 'national-convention', title: { en: 'National convention', hi: 'राष्ट्रीय सम्मेलन' } },
  { slug: 'march-to-secretariat', title: { en: 'March to the secretariat', hi: 'सचिवालय मार्च' } },
  { slug: 'women-employees-convention', title: { en: "Women employees' convention", hi: 'महिला कर्मचारी सम्मेलन' } },
  { slug: 'delegates-from-the-states', title: { en: 'Delegates from the states', hi: 'राज्यों के प्रतिनिधि' } },
];
