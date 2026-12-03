import { env } from 'cloudflare:workers';
import type { Lang } from '../i18n';
import { SLUG } from './form-utils';
import { PUBLICATION_COLUMNS, VISIBLE, type DocLang, type PublicationRow } from './publications';
import { getState, stateName, NATIONAL } from '../data/states';

/** A magazine: a series of issues, each issue a PDF in `publications`. */
export type MagazineRow = {
  id: number;
  slug: string;
  title_en: string;
  title_hi: string;
  description_en: string;
  description_hi: string;
  doc_lang: DocLang;
  state: string;
  org_id: number | null;
  allow_download: number;
  updated_at: string;
  org_short: string | null;
  org_slug: string | null;
};

export const MAGAZINE_COLUMNS = `id, slug, title_en, title_hi, description_en, description_hi, doc_lang, state, org_id,
  allow_download, updated_at,
  (SELECT o.short_name FROM organisations o WHERE o.id = org_id AND o.published = 1) AS org_short,
  (SELECT o.slug FROM organisations o WHERE o.id = org_id AND o.published = 1) AS org_slug`;

/** "2026-12" or "2026-12-2": the last part of an issue's address. */
export const ISSUE_KEY = /^\d{4}-(0[1-9]|1[0-2])(-[2-9])?$/;

export type MagazineWithLatest = MagazineRow & { latest: PublicationRow; issues: number };

/** Published magazines that have at least one visible issue, with their latest issue, newest first. */
export async function listMagazines(state: string | null = null): Promise<MagazineWithLatest[]> {
  const { results: mags } = await env.DB.prepare(
    `SELECT ${MAGAZINE_COLUMNS} FROM magazines WHERE published = 1 AND (?1 IS NULL OR state = ?1) LIMIT 200`,
  )
    .bind(state)
    .all<MagazineRow>();
  if (mags.length === 0) return [];
  const { results: issues } = await env.DB.prepare(
    `SELECT ${PUBLICATION_COLUMNS} FROM publications
      WHERE ${VISIBLE} AND magazine_id IN (SELECT value FROM json_each(?1))
      ORDER BY issue_month DESC, id DESC`,
  )
    .bind(JSON.stringify(mags.map((m) => m.id)))
    .all<PublicationRow>();
  return mags
    .map((m) => {
      const own = issues.filter((i) => i.magazine_id === m.id);
      return own.length ? { ...m, latest: own[0], issues: own.length } : null;
    })
    .filter((m): m is MagazineWithLatest => m !== null)
    .sort((a, b) => b.latest.issue_month.localeCompare(a.latest.issue_month));
}

export async function getPublishedMagazine(slug: string): Promise<MagazineRow | null> {
  if (!SLUG.test(slug)) return null;
  return env.DB.prepare(`SELECT ${MAGAZINE_COLUMNS} FROM magazines WHERE slug = ?1 AND published = 1`).bind(slug).first<MagazineRow>();
}

/** Every visible issue of a magazine, newest first. */
export async function listIssues(magazineId: number): Promise<PublicationRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${PUBLICATION_COLUMNS} FROM publications WHERE ${VISIBLE} AND magazine_id = ?1 ORDER BY issue_month DESC, id DESC LIMIT 1000`,
  )
    .bind(magazineId)
    .all<PublicationRow>();
  return results;
}

/** One visible issue by its address, e.g. /magazines/sangharsh-patrika/2026-12. */
export async function getPublishedIssue(magazineId: number, key: string): Promise<PublicationRow | null> {
  if (!ISSUE_KEY.test(key)) return null;
  return env.DB.prepare(`SELECT ${PUBLICATION_COLUMNS} FROM publications WHERE ${VISIBLE} AND magazine_id = ?1 AND issue_key = ?2`)
    .bind(magazineId, key)
    .first<PublicationRow>();
}

export type LocalizedMagazine = {
  slug: string;
  href: string;
  title: string;
  titleLang: Lang;
  otherTitle: string;
  description: string;
  descriptionLang: Lang;
  docLang: DocLang;
  state: { code: string; name: string; national: boolean };
  org: { name: string; href: string } | null;
};

export function localizeMagazine(m: MagazineRow, lang: Lang): LocalizedMagazine {
  const hi = lang === 'hi';
  const titleHi = hi && m.title_hi.trim() !== '';
  const descHi = hi && m.description_hi.trim() !== '';
  return {
    slug: m.slug,
    href: `/magazines/${m.slug}`,
    title: titleHi ? m.title_hi : m.title_en,
    titleLang: titleHi || !hi ? lang : 'en',
    otherTitle: hi ? m.title_en : m.title_hi,
    description: descHi ? m.description_hi : m.description_en,
    descriptionLang: descHi || !hi ? lang : 'en',
    docLang: m.doc_lang,
    state: { code: m.state, name: stateName(m.state, lang), national: m.state === NATIONAL || !getState(m.state) },
    org: m.org_short && m.org_slug ? { name: m.org_short, href: `/affiliates/${m.state}/${m.org_slug}` } : null,
  };
}
