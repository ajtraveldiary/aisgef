import { env } from 'cloudflare:workers';
import type { Lang } from '../i18n';
import { mediaUrl } from './media';
import { getState } from '../data/states';

/** A member of the National Executive (org_id NULL) or, from Phase 4.6, of an affiliate's committee. */
export type OfficeBearerRow = {
  id: number;
  org_id: number | null;
  name_en: string;
  name_hi: string;
  post_en: string;
  post_hi: string;
  state: string;
  photo_key: string;
  photo_width: number | null;
  photo_height: number | null;
  sort_order: number;
};

export const OFFICE_BEARER_COLUMNS =
  'id, org_id, name_en, name_hi, post_en, post_hi, state, photo_key, photo_width, photo_height, sort_order';

/** Published members in the order the admins set: the National Executive (orgId null) or one organisation's. */
export async function listOfficeBearers(orgId: number | null): Promise<OfficeBearerRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${OFFICE_BEARER_COLUMNS} FROM office_bearers
      WHERE org_id IS ?1 AND published = 1 ORDER BY sort_order, id LIMIT 500`,
  )
    .bind(orgId)
    .all<OfficeBearerRow>();
  return results;
}

export const listNationalExecutive = () => listOfficeBearers(null);

export type LocalizedOfficeBearer = {
  id: number;
  name: string;
  nameLang: Lang;
  post: string;
  postLang: Lang;
  state: string;
  photo: { src: string; width: number | null; height: number | null } | null;
  initials: string;
};

/** Pick the text for one language. Hindi falls back to English field by field. */
export function localizeOfficeBearer(p: OfficeBearerRow, lang: Lang): LocalizedOfficeBearer {
  const hi = lang === 'hi';
  const nameHi = hi && p.name_hi.trim() !== '';
  const postHi = hi && p.post_hi.trim() !== '';
  const state = getState(p.state);
  return {
    id: p.id,
    name: nameHi ? p.name_hi : p.name_en,
    nameLang: nameHi || !hi ? lang : 'en',
    post: postHi ? p.post_hi : p.post_en,
    postLang: postHi || !hi ? lang : 'en',
    // The federation itself isn't a state, so it isn't shown on a person's card.
    state: state && state.kind !== 'national' ? (hi ? state.hi : state.en) : '',
    photo: p.photo_key ? { src: mediaUrl(p.photo_key), width: p.photo_width, height: p.photo_height } : null,
    initials: initialsOf(p.name_en),
  };
}

/** "K. P. Gopinathan" -> "KG": first and last initials, shown when there is no photo. */
function initialsOf(name: string): string {
  const words = name.replace(/[^\p{L}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (first + last).toUpperCase();
}
