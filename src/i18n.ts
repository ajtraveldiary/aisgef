export const languages = {
  en: 'English',
  hi: 'हिंदी',
} as const;

export type Lang = keyof typeof languages;

export const ui = {
  en: {
    'site.tagline': 'Our new website is on its way.',
    'site.soon': 'Coming soon',
    'lang.switch': 'हिंदी',
  },
  hi: {
    'site.tagline': 'हमारी नई वेबसाइट जल्द आ रही है।',
    'site.soon': 'जल्द आ रहा है',
    'lang.switch': 'English',
  },
} as const;

export function t(lang: Lang, key: keyof (typeof ui)['en']) {
  return ui[lang][key] ?? ui.en[key];
}
