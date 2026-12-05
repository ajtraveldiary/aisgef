import { env } from 'cloudflare:workers';
import { localize, type Lang } from '../i18n';
import { todayInIndia } from './form-utils';
import { NATIONAL, STATES, type StateInfo } from '../data/states';
import { stateFromUrl } from './publications';

/** An event: a rally, strike, conference or meeting, by the federation or an affiliate organisation. */
export type EventRow = {
  id: number;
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
  /** Its affiliate organisation, when that is published. */
  org_short: string | null;
  org_slug: string | null;
  org_state: string | null;
};

const COLUMNS = `id, event_date, end_date, start_time, title_en, title_hi, place_en, place_hi, about_en, about_hi,
  link, org_id, featured,
  (SELECT o.short_name FROM organisations o WHERE o.id = org_id AND o.published = 1) AS org_short,
  (SELECT o.slug FROM organisations o WHERE o.id = org_id AND o.published = 1) AS org_slug,
  (SELECT o.state FROM organisations o WHERE o.id = org_id AND o.published = 1) AS org_state`;

/** Last day of the event: it counts as upcoming until that day is over in India. */
const LAST_DAY = `COALESCE(NULLIF(end_date, ''), event_date)`;
/** Events of one state's organisations, or the federation's own (state = "national"). */
const STATE_FILTER = `(?2 = '' OR COALESCE((SELECT o.state FROM organisations o WHERE o.id = org_id AND o.published = 1), '${NATIONAL}') = ?2)`;

/** The event the homepage hero shows: the featured one while it lasts, else the next upcoming one. */
export async function getHeroEvent(): Promise<EventRow | null> {
  return env.DB.prepare(
    `SELECT ${COLUMNS} FROM events WHERE published = 1 AND ${LAST_DAY} >= ?1
      ORDER BY featured DESC, event_date, start_time, id LIMIT 1`,
  )
    .bind(todayInIndia())
    .first<EventRow>();
}

/** Upcoming published events, soonest first, optionally for one state and leaving one event out. */
export async function upcomingEvents(limit: number, opts: { state?: string; excludeId?: number } = {}): Promise<EventRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${COLUMNS} FROM events WHERE published = 1 AND ${LAST_DAY} >= ?1 AND ${STATE_FILTER} AND id != ?4
      ORDER BY event_date, start_time, id LIMIT ?3`,
  )
    .bind(todayInIndia(), opts.state ?? '', limit, opts.excludeId ?? 0)
    .all<EventRow>();
  return results;
}

/** Past published events, most recent first. */
export async function pastEvents(limit: number, state = ''): Promise<EventRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${COLUMNS} FROM events WHERE published = 1 AND ${LAST_DAY} < ?1 AND ${STATE_FILTER}
      ORDER BY event_date DESC, start_time DESC, id DESC LIMIT ?3`,
  )
    .bind(todayInIndia(), state, limit)
    .all<EventRow>();
  return results;
}

/** An organisation's upcoming events. */
export async function orgUpcomingEvents(orgId: number, limit: number): Promise<EventRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${COLUMNS} FROM events WHERE published = 1 AND org_id = ?2 AND ${LAST_DAY} >= ?1
      ORDER BY event_date, start_time, id LIMIT ?3`,
  )
    .bind(todayInIndia(), orgId, limit)
    .all<EventRow>();
  return results;
}

/** How many published events each state has (the federation's own under "national"), for the filter. */
export async function eventStateCounts(): Promise<(StateInfo & { count: number })[]> {
  const { results } = await env.DB.prepare(
    `SELECT COALESCE(o.state, '${NATIONAL}') AS code, COUNT(*) AS count
       FROM events e LEFT JOIN organisations o ON o.id = e.org_id AND o.published = 1
      WHERE e.published = 1 GROUP BY code`,
  ).all<{ code: string; count: number }>();
  const counts = new Map(results.map((r) => [r.code, r.count]));
  return STATES.filter((s) => counts.has(s.code)).map((s) => ({ ...s, count: counts.get(s.code)! }));
}

export const PAST_EVENTS_SHOWN = 30;

/** Everything the Events page needs, from its address (?state=code). Null when the state is unknown. */
export async function loadEventsPage(url: URL) {
  const state = stateFromUrl(url);
  if (state === null) return null;
  const code = state?.code ?? '';
  const [upcoming, past, states] = await Promise.all([
    upcomingEvents(200, { state: code }), pastEvents(PAST_EVENTS_SHOWN, code), eventStateCounts(),
  ]);
  return { state: state ?? null, upcoming, past, states };
}

export type LocalizedEvent = {
  id: number;
  /** Anchor on the Events page, e.g. "event-12". */
  anchor: string;
  date: string;
  endDate: string;
  /** "11:00 am", or '' when no time is given. */
  time: string;
  /** The start time as HH:MM (India time), or '' (for the countdown). */
  startTime: string;
  /** The whole date in words, e.g. "12 December 2026" or "12–14 December 2026". */
  when: string;
  /** For date tiles: the day (or "12–14"), and the month and year. */
  tile: { day: string; month: string; year: string };
  /** The day of the week, e.g. "Saturday", or "Saturday – Monday" for several days. */
  weekday: string;
  title: string;
  titleLang: Lang;
  place: string;
  placeLang: Lang;
  about: string[];
  aboutLang: Lang;
  /** The event's own link (a news report, another website), localised for site pages; '' = none. */
  link: string;
  linkExternal: boolean;
  /** Where the event is described on this site: its row on the Events page. */
  href: string;
  org: { name: string; href: string } | null;
};

const locale = (lang: Lang) => (lang === 'hi' ? 'hi-IN' : 'en-IN');
const asDate = (iso: string) => new Date(`${iso}T12:00:00+05:30`);

function dateParts(iso: string, lang: Lang, month: 'short' | 'long') {
  const parts = new Intl.DateTimeFormat(locale(lang), { day: 'numeric', month, year: 'numeric', timeZone: 'Asia/Kolkata' }).formatToParts(asDate(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { day: get('day'), month: get('month'), year: get('year') };
}

/**
 * A Google Calendar "add event" link. The event is entered as whole days (the admin gives a start
 * time but no end), with the start time, if any, and the link to its details in the description.
 */
export function calendarUrl(e: LocalizedEvent, opts: { place: string; details: string }): string {
  const compact = (iso: string) => iso.replaceAll('-', '');
  // Google's end date is the day after the last one.
  const dayAfter = new Date(Date.parse(`${e.endDate || e.date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: e.title,
    dates: `${compact(e.date)}/${compact(dayAfter)}`,
    details: opts.details,
    ctz: 'Asia/Kolkata',
  });
  if (opts.place) params.set('location', opts.place);
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** Pick one language's text. Hindi falls back to English field by field. */
export function localizeEvent(e: EventRow, lang: Lang): LocalizedEvent {
  const hi = lang === 'hi';
  const pick = (en: string, hiText: string) => {
    const useHi = hi && hiText.trim() !== '';
    return { text: useHi ? hiText : en, lang: (useHi || !hi ? lang : 'en') as Lang };
  };
  const title = pick(e.title_en, e.title_hi);
  const place = pick(e.place_en, e.place_hi);
  const about = pick(e.about_en, e.about_hi);

  // Hindi short months use an abbreviation mark ("दिस॰"), so they are always spelled out.
  const tileMonth = hi ? 'long' : 'short';
  const start = dateParts(e.event_date, lang, tileMonth);
  const end = e.end_date && e.end_date !== e.event_date ? dateParts(e.end_date, lang, tileMonth) : null;
  const sameMonth = end && end.month === start.month && end.year === start.year;
  const tile = { day: sameMonth ? `${start.day}–${end!.day}` : start.day, month: start.month, year: start.year };

  const long = new Intl.DateTimeFormat(locale(lang), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
  const when = end ? long.formatRange(asDate(e.event_date), asDate(e.end_date)) : long.format(asDate(e.event_date));

  const day = new Intl.DateTimeFormat(locale(lang), { weekday: 'long', timeZone: 'Asia/Kolkata' });
  const weekday = end ? `${day.format(asDate(e.event_date))} – ${day.format(asDate(e.end_date))}` : day.format(asDate(e.event_date));

  let time = '';
  if (/^\d{2}:\d{2}$/.test(e.start_time)) {
    time = new Intl.DateTimeFormat(locale(lang), { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' })
      .format(new Date(`1970-01-01T${e.start_time}:00Z`));
  }

  const linkExternal = e.link.startsWith('http');
  return {
    id: e.id,
    anchor: `event-${e.id}`,
    date: e.event_date,
    endDate: e.end_date,
    time,
    startTime: /^\d{2}:\d{2}$/.test(e.start_time) ? e.start_time : '',
    when,
    tile,
    weekday,
    title: title.text,
    titleLang: title.lang,
    place: place.text,
    placeLang: place.lang,
    about: about.text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean),
    aboutLang: about.lang,
    link: e.link ? (linkExternal ? e.link : localize(lang, e.link)) : '',
    linkExternal,
    href: `${localize(lang, '/events')}#event-${e.id}`,
    org: e.org_short && e.org_slug && e.org_state
      ? { name: e.org_short, href: localize(lang, `/affiliates/${e.org_state}/${e.org_slug}`) }
      : null,
  };
}
