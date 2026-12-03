import { env } from 'cloudflare:workers';
import type { Lang } from '../i18n';
import { mediaUrl } from './media';
import { SLUG } from './form-utils';
import { getState, stateName, NATIONAL, STATES, type StateInfo } from '../data/states';

export type DocLang = 'en' | 'hi' | 'both';

export type PublicationRow = {
  id: number;
  slug: string;
  pub_date: string;
  title_en: string;
  title_hi: string;
  description_en: string;
  description_hi: string;
  doc_lang: DocLang;
  state: string;
  pdf_key: string;
  pdf_bytes: number;
  page_count: number;
  cover_key: string;
  cover_width: number | null;
  cover_height: number | null;
  cover_custom: number;
  allow_download: number;
  updated_at: string;
  org_id: number | null;
  /** Short name and slug of its organisation, when that is published. */
  org_short: string | null;
  org_slug: string | null;
};

export const PUBLICATIONS_PER_PAGE = 24;

export const PUBLICATION_COLUMNS = `id, slug, pub_date, title_en, title_hi, description_en, description_hi, doc_lang, state,
  pdf_key, pdf_bytes, page_count, cover_key, cover_width, cover_height, cover_custom, allow_download, updated_at, org_id,
  (SELECT o.short_name FROM organisations o WHERE o.id = org_id AND o.published = 1) AS org_short,
  (SELECT o.slug FROM organisations o WHERE o.id = org_id AND o.published = 1) AS org_slug`;

// Visitors only see published publications that have a PDF.
const VISIBLE = `published = 1 AND pdf_key != ''`;

/** One page of visible publications, newest first, optionally from one state only. */
export async function listPublishedPublications(page: number, state: string | null = null, perPage = PUBLICATIONS_PER_PAGE) {
  const [rows, count] = await env.DB.batch([
    env.DB.prepare(
      `SELECT ${PUBLICATION_COLUMNS} FROM publications WHERE ${VISIBLE} AND (?3 IS NULL OR state = ?3)
        ORDER BY pub_date DESC, id DESC LIMIT ?1 OFFSET ?2`,
    ).bind(perPage, (page - 1) * perPage, state),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM publications WHERE ${VISIBLE} AND (?1 IS NULL OR state = ?1)`).bind(state),
  ]);
  const total = (count.results[0] as { n: number } | undefined)?.n ?? 0;
  return { items: rows.results as PublicationRow[], total, pages: Math.max(1, Math.ceil(total / perPage)) };
}

export async function latestPublications(limit: number, excludeSlug = '', state: string | null = null): Promise<PublicationRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${PUBLICATION_COLUMNS} FROM publications WHERE ${VISIBLE} AND slug != ?2 AND (?3 IS NULL OR state = ?3)
      ORDER BY pub_date DESC, id DESC LIMIT ?1`,
  )
    .bind(limit, excludeSlug, state)
    .all<PublicationRow>();
  return results;
}

/** An organisation's visible publications, newest first. */
export async function listOrgPublications(orgId: number, limit: number): Promise<PublicationRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${PUBLICATION_COLUMNS} FROM publications WHERE ${VISIBLE} AND org_id = ?2 ORDER BY pub_date DESC, id DESC LIMIT ?1`,
  )
    .bind(limit, orgId)
    .all<PublicationRow>();
  return results;
}

export async function getPublishedPublication(slug: string): Promise<PublicationRow | null> {
  if (!SLUG.test(slug)) return null;
  return env.DB.prepare(`SELECT ${PUBLICATION_COLUMNS} FROM publications WHERE slug = ?1 AND ${VISIBLE}`)
    .bind(slug)
    .first<PublicationRow>();
}

export type StateCount = StateInfo & { count: number };

/** The federation and the states that have at least one visible publication, in list order, with counts. */
export async function listPublicationStates(): Promise<StateCount[]> {
  const { results } = await env.DB.prepare(
    `SELECT state, COUNT(*) AS n FROM publications WHERE ${VISIBLE} GROUP BY state`,
  ).all<{ state: string; n: number }>();
  const counts = new Map(results.map((r) => [r.state, r.n]));
  return STATES.filter((s) => counts.has(s.code)).map((s) => ({ ...s, count: counts.get(s.code)! }));
}

/** Read ?state=code. Undefined when absent, null when it isn't a known state. */
export function stateFromUrl(url: URL): StateInfo | null | undefined {
  const raw = url.searchParams.get('state');
  if (raw === null || raw === '') return undefined; // "Everyone" in the filter sends an empty value
  return getState(raw) ?? null;
}

/** "4.2 MB", "850 KB". */
export function formatBytes(bytes: number, lang: Lang): string {
  const number = new Intl.NumberFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { maximumFractionDigits: 1 });
  if (bytes >= 1024 * 1024) return `${number.format(bytes / (1024 * 1024))} MB`;
  return `${number.format(Math.max(1, Math.round(bytes / 1024)))} KB`;
}

export type LocalizedPublication = {
  slug: string;
  date: string;
  title: string;
  titleLang: Lang;
  description: string;
  descriptionLang: Lang;
  docLang: DocLang;
  state: { code: string; name: string; national: boolean };
  /** The affiliate organisation that published it, if any. */
  org: { name: string; href: string } | null;
  pages: number;
  size: string;
  pdf: string;
  download: boolean;
  cover: { src: string; width: number | null; height: number | null } | null;
};

/** Pick the text for one language. Hindi falls back to English field by field. */
export function localizePublication(p: PublicationRow, lang: Lang): LocalizedPublication {
  const hi = lang === 'hi';
  const titleHi = hi && p.title_hi.trim() !== '';
  const descHi = hi && p.description_hi.trim() !== '';
  return {
    slug: p.slug,
    date: p.pub_date,
    title: titleHi ? p.title_hi : p.title_en,
    titleLang: titleHi || !hi ? lang : 'en',
    description: descHi ? p.description_hi : p.description_en,
    descriptionLang: descHi || !hi ? lang : 'en',
    docLang: p.doc_lang,
    state: { code: p.state, name: stateName(p.state, lang), national: p.state === NATIONAL || !getState(p.state) },
    org: p.org_short && p.org_slug ? { name: p.org_short, href: `/affiliates/${p.state}/${p.org_slug}` } : null,
    pages: p.page_count,
    size: formatBytes(p.pdf_bytes, lang),
    pdf: mediaUrl(p.pdf_key),
    download: p.allow_download === 1,
    cover: p.cover_key ? { src: mediaUrl(p.cover_key), width: p.cover_width, height: p.cover_height } : null,
  };
}
