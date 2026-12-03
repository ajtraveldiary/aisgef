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
