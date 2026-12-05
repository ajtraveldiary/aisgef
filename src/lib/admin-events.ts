import { env } from 'cloudflare:workers';
import type { EventRow } from './events';
import { isRealDate, todayInIndia } from './form-utils';
import { readOrgField, normaliseUrl } from './admin-organisations';

export type AdminEventRow = Omit<EventRow, 'org_short' | 'org_slug' | 'org_state'> & {
  published: number;
  created_at: string;
  updated_at: string;
  updated_by: string;
  /** Its organisation's short name, published or not. */
  org_name: string | null;
};

export type EventInput = {
  event_date: string;
  end_date: string;
  start_time: string;
  title_en: string;
  title_hi: string;
  place_en: string;
  place_hi: string;
  about_en: string;
  about_hi: string;
  link: string;
  org_id: number | null;
  featured: number;
  published: number;
};

export type EventErrors = Partial<Record<keyof EventInput, string>>;

export const EVENT_LIMITS = { title: 140, place: 160, about: 1500, link: 500 };
const L = EVENT_LIMITS;

const ADMIN_COLUMNS = `e.*, (SELECT o.short_name FROM organisations o WHERE o.id = e.org_id) AS org_name`;

/** Every event, newest date first. */
export async function listAllEvents(): Promise<AdminEventRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${ADMIN_COLUMNS} FROM events e ORDER BY e.event_date DESC, e.start_time DESC, e.id DESC LIMIT 500`,
  ).all<AdminEventRow>();
  return results;
}

export async function countEvents(): Promise<{ upcoming: number; drafts: number }> {
  const row = await env.DB.prepare(
    `SELECT COALESCE(SUM(published = 1 AND COALESCE(NULLIF(end_date, ''), event_date) >= ?1), 0) AS upcoming,
            COALESCE(SUM(published = 0), 0) AS drafts
       FROM events`,
  )
    .bind(todayInIndia())
    .first<{ upcoming: number; drafts: number }>();
  return row ?? { upcoming: 0, drafts: 0 };
}

export async function getEventForEdit(id: string | undefined): Promise<AdminEventRow | null> {
  if (!id || !/^[1-9][0-9]{0,9}$/.test(id)) return null;
  return env.DB.prepare(`SELECT ${ADMIN_COLUMNS} FROM events e WHERE e.id = ?1`).bind(Number(id)).first<AdminEventRow>();
}

/** The event has finished (its last day is before today in India). */
export function eventHasPassed(e: Pick<EventRow, 'event_date' | 'end_date'>): boolean {
  return (e.end_date || e.event_date) < todayInIndia();
}

export const emptyEvent = (): EventInput => ({
  event_date: '', end_date: '', start_time: '', title_en: '', title_hi: '', place_en: '', place_hi: '',
  about_en: '', about_hi: '', link: '', org_id: null, featured: 0, published: 1,
});

export function eventInput(e: AdminEventRow): EventInput {
  const { event_date, end_date, start_time, title_en, title_hi, place_en, place_hi, about_en, about_hi, link, org_id, featured, published } = e;
  return { event_date, end_date, start_time, title_en, title_hi, place_en, place_hi, about_en, about_hi, link, org_id, featured, published };
}

/** Read, trim and validate the event form. */
export async function parseEventForm(form: FormData): Promise<{ input: EventInput; errors: EventErrors }> {
  const line = (name: string) => String(form.get(name) ?? '').trim().replace(/\s+/g, ' ');
  // Plain text that keeps its paragraphs: lines trimmed, at most one blank line between paragraphs.
  const block = (name: string) =>
    String(form.get(name) ?? '').replace(/\r/g, '').split('\n').map((l) => l.trim().replace(/\s+/g, ' ')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const errors: EventErrors = {};
  const input: EventInput = {
    event_date: line('event_date'),
    end_date: line('end_date'),
    start_time: line('start_time'),
    title_en: line('title_en'),
    title_hi: line('title_hi'),
    place_en: line('place_en'),
    place_hi: line('place_hi'),
    about_en: block('about_en'),
    about_hi: block('about_hi'),
    link: line('link'),
    org_id: (await readOrgField(form)).orgId,
    featured: form.get('featured') === 'on' ? 1 : 0,
    published: form.get('published') === 'on' ? 1 : 0,
  };

  if (!input.title_en) errors.title_en = 'Name the event in English, for example "Karmachari Aakrosh Rally".';
  for (const k of ['title_en', 'title_hi'] as const) {
    if (input[k].length > L.title) errors[k] = `Keep the name under ${L.title} characters.`;
  }
  if (!input.event_date) errors.event_date = 'Choose the date of the event.';
  else if (!isRealDate(input.event_date)) errors.event_date = 'Choose a real date.';
  if (input.end_date) {
    if (!isRealDate(input.end_date)) errors.end_date = 'Choose a real date, or leave it empty for a one-day event.';
    else if (input.event_date && input.end_date < input.event_date) errors.end_date = 'The last day can’t be before the first day.';
    else if (input.end_date === input.event_date) input.end_date = '';
  }
  if (input.start_time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.start_time)) errors.start_time = 'Enter a time like 11:00, or leave it empty.';
  if (!input.place_en) errors.place_en = 'Say where it happens, for example "Ramlila Maidan, New Delhi".';
  for (const k of ['place_en', 'place_hi'] as const) {
    if (input[k].length > L.place) errors[k] = `Keep this under ${L.place} characters.`;
  }
  for (const k of ['about_en', 'about_hi'] as const) {
    if (input[k].length > L.about) errors[k] = `Keep this under ${L.about} characters.`;
  }
  if (input.link.startsWith('/')) {
    if (!/^\/[A-Za-z0-9\-._~/%?#=&]*$/.test(input.link) || input.link.length > L.link) {
      errors.link = 'Enter a page of this site, like /news/rally-on-12-december, or a full web address.';
    }
  } else {
    const { url, ok } = normaliseUrl(input.link);
    input.link = url;
    if (!ok || url.length > L.link) errors.link = 'Enter a page of this site, like /news/rally-on-12-december, or a full web address.';
  }
  if (input.featured && !input.published) errors.featured = 'A draft can’t be featured. Tick "Published" as well, or untick this.';

  return { input, errors };
}

const FIELDS = ['event_date', 'end_date', 'start_time', 'title_en', 'title_hi', 'place_en', 'place_hi', 'about_en', 'about_hi', 'link', 'org_id', 'featured', 'published'] as const;

/** Featuring an event takes the feature away from any other, so the hero has one choice. */
const unfeatureOthers = (keepId: number) => env.DB.prepare(`UPDATE events SET featured = 0 WHERE featured = 1 AND id != ?1`).bind(keepId);

export async function createEvent(input: EventInput, email: string): Promise<number> {
  const row = await env.DB.prepare(
    `INSERT INTO events (${FIELDS.join(', ')}, updated_by) VALUES (${FIELDS.map((_, i) => `?${i + 1}`).join(', ')}, ?${FIELDS.length + 1}) RETURNING id`,
  )
    .bind(...FIELDS.map((f) => input[f]), email)
    .first<{ id: number }>();
  const id = row!.id;
  if (input.featured) await unfeatureOthers(id).run();
  return id;
}

export async function updateEvent(id: number, input: EventInput, email: string): Promise<void> {
  const update = env.DB.prepare(
    `UPDATE events SET ${FIELDS.map((f, i) => `${f} = ?${i + 2}`).join(', ')}, updated_at = datetime('now'), updated_by = ?${FIELDS.length + 2} WHERE id = ?1`,
  ).bind(id, ...FIELDS.map((f) => input[f]), email);
  await env.DB.batch(input.featured ? [update, unfeatureOthers(id)] : [update]);
}

export async function deleteEvent(id: number): Promise<void> {
  await env.DB.prepare(`DELETE FROM events WHERE id = ?1`).bind(id).run();
}
