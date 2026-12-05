import { env } from 'cloudflare:workers';
import type { Lang } from '../i18n';
import { isRealDate, todayInIndia, readDimension } from './form-utils';
import { normaliseUrl } from './admin-organisations';
import { storeImage, deleteMedia, mediaUrl } from './media';

/** The current campaign at the top of the homepage: one row, edited in Admin → Homepage campaign. */
export type CampaignRow = {
  headline_en: string;
  headline_hi: string;
  text_en: string;
  text_hi: string;
  action_date: string;
  action_en: string;
  action_hi: string;
  action_link: string;
  demands_en: string;
  demands_hi: string;
  /** Optional photograph behind the next-action poster (R2 key under campaign/, '' = none). */
  photo_key: string;
  photo_width: number | null;
  photo_height: number | null;
  updated_at: string;
  updated_by: string;
};

export type CampaignInput = Omit<CampaignRow, 'updated_at' | 'updated_by' | 'photo_key' | 'photo_width' | 'photo_height'>;
export type CampaignErrors = Partial<Record<keyof CampaignInput | 'photo', string>>;

/** What the admin asked for the photo: keep it, remove it, or replace it with a new upload. */
export type PhotoChange =
  | { kind: 'keep' }
  | { kind: 'remove' }
  | { kind: 'replace'; file: File; width: number | null; height: number | null };

const EMPTY: CampaignRow = {
  headline_en: '', headline_hi: '', text_en: '', text_hi: '', action_date: '', action_en: '', action_hi: '',
  action_link: '', demands_en: '', demands_hi: '', photo_key: '', photo_width: null, photo_height: null,
  updated_at: '', updated_by: '',
};

export async function getCampaign(): Promise<CampaignRow> {
  const row = await env.DB.prepare(`SELECT * FROM campaign WHERE id = 1`).first<CampaignRow>();
  return row ?? EMPTY;
}

const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);

/** The next action's date has passed (in India), so the homepage no longer shows it. */
export function actionHasPassed(c: Pick<CampaignRow, 'action_date'>): boolean {
  return c.action_date !== '' && c.action_date < todayInIndia();
}

export type LocalizedCampaign = {
  /** Headline in the page's language, then the other language's (null when there is no Hindi). */
  headline: { text: string; lang: Lang };
  headlineOther: { text: string; lang: Lang } | null;
  text: string;
  textLang: Lang;
  /** Null when no date is set or it has passed. */
  action: { date: string; text: string; lang: Lang; href: string } | null;
  demands: string[];
  demandsLang: Lang;
  /** Decorative photograph for the hero, or null. */
  photo: { src: string; width: number | null; height: number | null } | null;
};

export function localizeCampaign(c: CampaignRow, lang: Lang): LocalizedCampaign {
  const en = { text: c.headline_en, lang: 'en' as Lang };
  const hi = c.headline_hi.trim() ? { text: c.headline_hi, lang: 'hi' as Lang } : null;
  const [headline, headlineOther] = lang === 'hi' && hi ? [hi, en] : [en, hi];
  const textHi = lang === 'hi' && c.text_hi.trim() !== '';
  const actionHi = lang === 'hi' && c.action_hi.trim() !== '';
  const demandsHi = lang === 'hi' && c.demands_hi.trim() !== '';
  const showAction = c.action_date !== '' && !actionHasPassed(c) && (c.action_en.trim() !== '' || c.action_hi.trim() !== '');
  return {
    headline,
    headlineOther,
    text: textHi ? c.text_hi : c.text_en,
    textLang: textHi || lang === 'en' ? lang : 'en',
    action: showAction
      ? { date: c.action_date, text: actionHi ? c.action_hi : c.action_en, lang: actionHi || lang === 'en' ? lang : 'en', href: c.action_link }
      : null,
    demands: lines(demandsHi ? c.demands_hi : c.demands_en),
    demandsLang: demandsHi || lang === 'en' ? lang : 'en',
    photo: c.photo_key ? { src: mediaUrl(c.photo_key), width: c.photo_width, height: c.photo_height } : null,
  };
}

/* ---------- Admin ---------- */

export const CAMPAIGN_LIMITS = { headline: 70, text: 320, action: 160, demand: 160, demands: 8, link: 500 };
const L = CAMPAIGN_LIMITS;

export function parseCampaignForm(form: FormData): { input: CampaignInput; errors: CampaignErrors; photo: PhotoChange } {
  const line = (name: string) => String(form.get(name) ?? '').trim().replace(/\s+/g, ' ');
  const block = (name: string) => lines(String(form.get(name) ?? '').replace(/\r/g, '')).map((l) => l.replace(/\s+/g, ' ')).join('\n');
  const errors: CampaignErrors = {};
  const input: CampaignInput = {
    headline_en: line('headline_en'),
    headline_hi: line('headline_hi'),
    text_en: line('text_en'),
    text_hi: line('text_hi'),
    action_date: line('action_date'),
    action_en: line('action_en'),
    action_hi: line('action_hi'),
    action_link: line('action_link'),
    demands_en: block('demands_en'),
    demands_hi: block('demands_hi'),
  };

  if (!input.headline_en) errors.headline_en = 'Write the headline in English.';
  for (const k of ['headline_en', 'headline_hi'] as const) {
    if (input[k].length > L.headline) errors[k] = `Keep the headline under ${L.headline} characters, so it fits the placard.`;
  }
  if (!input.text_en) errors.text_en = 'Write one or two sentences in English.';
  for (const k of ['text_en', 'text_hi'] as const) {
    if (input[k].length > L.text) errors[k] = `Keep this under ${L.text} characters.`;
  }

  if (input.action_date && !isRealDate(input.action_date)) errors.action_date = 'Choose a real date.';
  else if (input.action_date && !input.action_en) errors.action_en = 'Say what happens on this date, and where.';
  else if (!input.action_date && (input.action_en || input.action_hi)) errors.action_date = 'Choose the date of the next action, or empty its description.';
  for (const k of ['action_en', 'action_hi'] as const) {
    if (input[k].length > L.action) errors[k] = `Keep this under ${L.action} characters.`;
  }
  if (input.action_link.startsWith('/')) {
    if (!/^\/[A-Za-z0-9\-._~/%?#=&]*$/.test(input.action_link) || input.action_link.length > L.link) {
      errors.action_link = 'Enter a page of this site, like /news/rally-on-12-december, or a full web address.';
    }
  } else {
    const { url, ok } = normaliseUrl(input.action_link);
    input.action_link = url;
    if (!ok || url.length > L.link) errors.action_link = 'Enter a page of this site, like /news/rally-on-12-december, or a full web address.';
  }

  const en = lines(input.demands_en);
  const hi = lines(input.demands_hi);
  if (en.length > L.demands) errors.demands_en = `List ${L.demands} demands at most.`;
  else if (en.some((d) => d.length > L.demand)) errors.demands_en = `Keep each demand under ${L.demand} characters.`;
  if (hi.length && hi.length !== en.length) {
    errors.demands_hi = `The Hindi list has ${hi.length} ${hi.length === 1 ? 'line' : 'lines'} and the English list ${en.length}. Give both the same number, or leave the Hindi list empty.`;
  } else if (hi.some((d) => d.length > L.demand)) errors.demands_hi = `Keep each demand under ${L.demand} characters.`;

  const file = form.get('photo');
  let photo: PhotoChange = { kind: 'keep' };
  if (file instanceof File && file.size > 0) {
    photo = { kind: 'replace', file, width: readDimension(form.get('photo_width')), height: readDimension(form.get('photo_height')) };
  } else if (form.get('remove_photo') === 'on') {
    photo = { kind: 'remove' };
  }

  return { input, errors, photo };
}

/**
 * Apply the photo change after the text is saved: store a new upload, point the campaign at it,
 * then delete the old file. Returns an error message for the form when the upload is refused.
 */
export async function saveCampaignPhoto(change: PhotoChange, current: CampaignRow): Promise<string | null> {
  if (change.kind === 'keep') return null;
  let key = '';
  let width: number | null = null;
  let height: number | null = null;
  if (change.kind === 'replace') {
    const stored = await storeImage(change.file, 'campaign');
    if (!stored.ok) return stored.error;
    [key, width, height] = [stored.key, change.width, change.height];
  }
  await env.DB.prepare(`UPDATE campaign SET photo_key = ?1, photo_width = ?2, photo_height = ?3 WHERE id = 1`)
    .bind(key, width, height)
    .run();
  // Only remove the old file once the database no longer points at it.
  if (current.photo_key && current.photo_key !== key) await deleteMedia(current.photo_key);
  return null;
}

export async function saveCampaign(input: CampaignInput, email: string): Promise<void> {
  const keys = Object.keys(input) as (keyof CampaignInput)[];
  await env.DB.prepare(
    `UPDATE campaign SET ${keys.map((k, i) => `${k} = ?${i + 1}`).join(', ')}, updated_at = datetime('now'), updated_by = ?${keys.length + 1} WHERE id = 1`,
  )
    .bind(...keys.map((k) => input[k]), email)
    .run();
}
