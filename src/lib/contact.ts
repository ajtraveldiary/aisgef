import { env } from 'cloudflare:workers';
import type { Lang } from '../i18n';
import { normaliseUrl } from './admin-organisations';

/** The central office's contact details: one row, shown on /contact and in the footer. */
export type ContactRow = {
  address_en: string;
  address_hi: string;
  phone: string;
  whatsapp: string;
  email: string;
  hours_en: string;
  hours_hi: string;
  map_url: string;
  facebook: string;
  instagram: string;
  x: string;
  youtube: string;
  updated_at: string;
  updated_by: string;
};

export type ContactInput = Omit<ContactRow, 'updated_at' | 'updated_by'>;
export type ContactErrors = Partial<Record<keyof ContactInput, string>>;

const EMPTY: ContactRow = {
  address_en: '', address_hi: '', phone: '', whatsapp: '', email: '', hours_en: '', hours_hi: '', map_url: '',
  facebook: '', instagram: '', x: '', youtube: '', updated_at: '', updated_by: '',
};

export const SOCIAL = [
  { key: 'facebook', label: 'Facebook', example: 'https://www.facebook.com/aisgef' },
  { key: 'instagram', label: 'Instagram', example: 'https://www.instagram.com/aisgef' },
  { key: 'x', label: 'X (Twitter)', example: 'https://x.com/aisgef' },
  { key: 'youtube', label: 'YouTube', example: 'https://www.youtube.com/@aisgef' },
] as const;

export async function getContact(): Promise<ContactRow> {
  const row = await env.DB.prepare(`SELECT * FROM contact_details WHERE id = 1`).first<ContactRow>();
  return row ?? EMPTY;
}

const list = (s: string) => s.split(',').map((p) => p.trim()).filter(Boolean);
const digits = (s: string) => s.replace(/[^0-9+]/g, '');

export type LocalizedContact = {
  address: string;
  addressLang: Lang;
  hours: string;
  hoursLang: Lang;
  phones: { label: string; href: string }[];
  whatsapp: { label: string; href: string } | null;
  emails: string[];
  map: string;
  links: { key: (typeof SOCIAL)[number]['key']; label: string; href: string }[];
  /** Nothing has been filled in yet. */
  empty: boolean;
};

export function localizeContact(c: ContactRow, lang: Lang): LocalizedContact {
  const hi = lang === 'hi';
  const addressHi = hi && c.address_hi.trim() !== '';
  const hoursHi = hi && c.hours_hi.trim() !== '';
  const wa = digits(c.whatsapp).replace(/^\+/, '');
  const result: LocalizedContact = {
    address: addressHi ? c.address_hi : c.address_en,
    addressLang: addressHi || !hi ? lang : 'en',
    hours: hoursHi ? c.hours_hi : c.hours_en,
    hoursLang: hoursHi || !hi ? lang : 'en',
    phones: list(c.phone).map((p) => ({ label: p, href: `tel:${digits(p)}` })),
    // wa.me needs the number with country code and no "+" or spaces; 10 digits = an Indian mobile number.
    whatsapp: wa ? { label: c.whatsapp, href: `https://wa.me/${wa.length === 10 ? `91${wa}` : wa}` } : null,
    emails: list(c.email),
    map: c.map_url,
    links: SOCIAL.filter((s) => c[s.key]).map((s) => ({ key: s.key, label: s.label.replace(' (Twitter)', ''), href: c[s.key] })),
    empty: false,
  };
  result.empty = !result.address && !result.phones.length && !result.whatsapp && !result.emails.length && !result.links.length;
  return result;
}

/* ---------- Admin ---------- */

const LIMITS = { address: 500, hours: 200, phone: 120, whatsapp: 20, email: 250, url: 500 };

export function parseContactForm(form: FormData): { input: ContactInput; errors: ContactErrors } {
  const line = (name: string) => String(form.get(name) ?? '').trim().replace(/\s+/g, ' ');
  const block = (name: string) => String(form.get(name) ?? '').replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
  const errors: ContactErrors = {};
  const input: ContactInput = {
    address_en: block('address_en'),
    address_hi: block('address_hi'),
    phone: line('phone'),
    whatsapp: line('whatsapp'),
    email: list(line('email').toLowerCase()).join(', '),
    hours_en: line('hours_en'),
    hours_hi: line('hours_hi'),
    map_url: line('map_url'),
    facebook: line('facebook'),
    instagram: line('instagram'),
    x: line('x'),
    youtube: line('youtube'),
  };

  if (input.address_en.length > LIMITS.address) errors.address_en = `Keep the address under ${LIMITS.address} characters.`;
  if (input.address_hi.length > LIMITS.address) errors.address_hi = `Keep the address under ${LIMITS.address} characters.`;
  if (input.phone.length > LIMITS.phone || (input.phone && !/^[0-9+()\-\/,. ]+$/.test(input.phone))) {
    errors.phone = 'Use digits, spaces and + ( ) - / only. Separate several numbers with commas.';
  }
  const wa = digits(input.whatsapp);
  if (input.whatsapp && (!/^[0-9+()\- ]+$/.test(input.whatsapp) || wa.replace('+', '').length < 10 || wa.length > LIMITS.whatsapp)) {
    errors.whatsapp = 'Enter one mobile number, for example +91 94470 00000.';
  }
  if (input.email.length > LIMITS.email || list(input.email).some((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))) {
    errors.email = 'Enter addresses like office@example.org. Separate several with commas.';
  }
  if (input.hours_en.length > LIMITS.hours) errors.hours_en = `Keep this under ${LIMITS.hours} characters.`;
  if (input.hours_hi.length > LIMITS.hours) errors.hours_hi = `Keep this under ${LIMITS.hours} characters.`;
  for (const key of ['map_url', 'facebook', 'instagram', 'x', 'youtube'] as const) {
    const { url, ok } = normaliseUrl(input[key]);
    input[key] = url;
    if (!ok || url.length > LIMITS.url) errors[key] = 'Enter a web address starting with https://, or leave it empty.';
  }
  return { input, errors };
}

export async function saveContact(input: ContactInput, email: string): Promise<void> {
  const keys = Object.keys(input) as (keyof ContactInput)[];
  await env.DB.prepare(
    `UPDATE contact_details SET ${keys.map((k, i) => `${k} = ?${i + 1}`).join(', ')}, updated_at = datetime('now'), updated_by = ?${keys.length + 1} WHERE id = 1`,
  )
    .bind(...keys.map((k) => input[k]), email)
    .run();
}
