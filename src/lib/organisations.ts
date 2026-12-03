import { env } from 'cloudflare:workers';
import type { Lang } from '../i18n';
import { mediaUrl } from './media';
import { SLUG } from './form-utils';
import { STATES, getState, type StateInfo } from '../data/states';

/** An affiliate organisation: a state-level union of government employees that belongs to AISGEF. */
export type OrgRow = {
  id: number;
  slug: string;
  state: string;
  short_name: string;
  name_en: string;
  name_hi: string;
  about_en: string;
  about_hi: string;
  founded: string;
  logo_key: string;
  logo_width: number | null;
  logo_height: number | null;
  address: string;
  phone: string;
  email: string;
  website: string;
  facebook: string;
  instagram: string;
  x: string;
  youtube: string;
  updated_at: string;
};

/** The few columns lists, cards and the menu need. */
export type OrgSummary = Pick<OrgRow, 'id' | 'slug' | 'state' | 'short_name' | 'name_en' | 'name_hi' | 'logo_key' | 'logo_width' | 'logo_height'>;

export const ORG_COLUMNS = `id, slug, state, short_name, name_en, name_hi, about_en, about_hi, founded,
  logo_key, logo_width, logo_height, address, phone, email, website, facebook, instagram, x, youtube, updated_at`;
const SUMMARY_COLUMNS = 'id, slug, state, short_name, name_en, name_hi, logo_key, logo_width, logo_height';

/** Every published organisation, A to Z by short name. Also used for the menu, so it stays small. */
export async function listPublishedOrgs(): Promise<OrgSummary[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${SUMMARY_COLUMNS} FROM organisations WHERE published = 1 ORDER BY short_name COLLATE NOCASE, id LIMIT 1000`,
  ).all<OrgSummary>();
  return results;
}

export type StateGroup<T> = { state: StateInfo; orgs: T[] };

/** Group organisations by state, in the order of the states list. States without any are left out. */
export function groupByState<T extends { state: string }>(orgs: T[]): StateGroup<T>[] {
  return STATES.filter((s) => s.kind !== 'national')
    .map((state) => ({ state, orgs: orgs.filter((o) => o.state === state.code) }))
    .filter((g) => g.orgs.length > 0);
}

/** A published organisation by its slug, or null. The caller checks the state in the address. */
export async function getPublishedOrg(slug: string): Promise<OrgRow | null> {
  if (!SLUG.test(slug)) return null;
  return env.DB.prepare(`SELECT ${ORG_COLUMNS} FROM organisations WHERE slug = ?1 AND published = 1`).bind(slug).first<OrgRow>();
}

/** Published organisations by id, for labelling publications and news. */
export async function getOrgsByIds(ids: (number | null)[]): Promise<Map<number, OrgSummary>> {
  const wanted = [...new Set(ids.filter((id): id is number => typeof id === 'number'))];
  if (wanted.length === 0) return new Map();
  const { results } = await env.DB.prepare(
    `SELECT ${SUMMARY_COLUMNS} FROM organisations WHERE published = 1 AND id IN (SELECT value FROM json_each(?1))`,
  )
    .bind(JSON.stringify(wanted))
    .all<OrgSummary>();
  return new Map(results.map((o) => [o.id, o]));
}

export function orgPath(org: { state: string; slug: string }): string {
  return `/affiliates/${org.state}/${org.slug}`;
}

/** Read /affiliates/<state>: the state, or null when the code is unknown or is the federation itself. */
export function stateFromParam(code: string | undefined): StateInfo | null {
  const state = getState(code ?? '');
  return state && state.kind !== 'national' ? state : null;
}

export type LocalizedOrgSummary = {
  id: number;
  slug: string;
  href: string;
  shortName: string;
  name: string;
  nameLang: Lang;
  stateName: string;
  logo: { src: string; width: number | null; height: number | null } | null;
};

export function localizeOrgSummary(o: OrgSummary, lang: Lang): LocalizedOrgSummary {
  const hi = lang === 'hi' && o.name_hi.trim() !== '';
  const state = getState(o.state);
  return {
    id: o.id,
    slug: o.slug,
    href: orgPath(o),
    shortName: o.short_name,
    name: hi ? o.name_hi : o.name_en,
    nameLang: hi || lang === 'en' ? lang : 'en',
    stateName: state ? (lang === 'hi' ? state.hi : state.en) : '',
    logo: o.logo_key ? { src: mediaUrl(o.logo_key), width: o.logo_width, height: o.logo_height } : null,
  };
}

export type LocalizedOrg = LocalizedOrgSummary & {
  about: string;
  aboutLang: Lang;
  founded: string;
  address: string;
  phone: string;
  email: string;
  links: { kind: 'website' | 'facebook' | 'instagram' | 'x' | 'youtube'; href: string; label: string }[];
};

export function localizeOrg(o: OrgRow, lang: Lang): LocalizedOrg {
  const aboutHi = lang === 'hi' && o.about_hi.trim() !== '';
  const links = (['website', 'facebook', 'instagram', 'x', 'youtube'] as const)
    .filter((kind) => o[kind])
    .map((kind) => ({ kind, href: o[kind], label: kind === 'website' ? displayUrl(o.website) : '' }));
  return {
    ...localizeOrgSummary(o, lang),
    about: aboutHi ? o.about_hi : o.about_en,
    aboutLang: aboutHi || lang === 'en' ? lang : 'en',
    founded: o.founded,
    address: o.address,
    phone: o.phone,
    email: o.email,
    links,
  };
}

/** "https://www.fseto.org/" -> "fseto.org" */
function displayUrl(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
}
