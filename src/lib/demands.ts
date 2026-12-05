import { env } from 'cloudflare:workers';
import type { Lang } from '../i18n';

/** One of the federation's demands, with its own page: /demands/<slug> (Admin → Demands). */
export type DemandRow = {
  id: number;
  slug: string;
  sort_order: number;
  title_en: string;
  title_hi: string;
  summary_en: string;
  summary_hi: string;
  body_en: string;
  body_hi: string;
  updated_at: string;
};

export type DemandListRow = Omit<DemandRow, 'body_en' | 'body_hi'>;

export const DEMAND_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const LIST_COLUMNS = 'id, slug, sort_order, title_en, title_hi, summary_en, summary_hi, updated_at';

/** Every published demand, in its order on the list. */
export async function listPublishedDemands(): Promise<DemandListRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${LIST_COLUMNS} FROM demands WHERE published = 1 ORDER BY sort_order, id`,
  ).all<DemandListRow>();
  return results;
}

/** A published demand, or null when the slug is unknown, malformed or a draft. */
export async function getPublishedDemand(slug: string): Promise<DemandRow | null> {
  if (!DEMAND_SLUG.test(slug)) return null;
  return env.DB.prepare(`SELECT ${LIST_COLUMNS}, body_en, body_hi FROM demands WHERE slug = ?1 AND published = 1`)
    .bind(slug)
    .first<DemandRow>();
}

export type LocalizedDemand = {
  slug: string;
  /** Its number on the list, counted from 1 among the published demands. */
  number: number;
  title: string;
  titleLang: Lang;
  summary: string;
  summaryLang: Lang;
};

/** Pick the text for one language. Hindi falls back to English field by field. */
export function localizeDemand(item: DemandListRow, number: number, lang: Lang): LocalizedDemand {
  const hi = lang === 'hi';
  const titleHi = hi && item.title_hi.trim() !== '';
  const summaryHi = hi && item.summary_hi.trim() !== '';
  return {
    slug: item.slug,
    number,
    title: titleHi ? item.title_hi : item.title_en,
    titleLang: titleHi || !hi ? lang : 'en',
    summary: summaryHi ? item.summary_hi : item.summary_en,
    summaryLang: summaryHi || !hi ? lang : 'en',
  };
}

/** The page's text in one language, with the language it is actually written in. */
export function localizeDemandBody(item: DemandRow, lang: Lang): { body: string; bodyLang: Lang } {
  const useHindi = lang === 'hi' && item.body_hi.trim() !== '';
  return { body: useHindi ? item.body_hi : item.body_en, bodyLang: useHindi || lang === 'en' ? lang : 'en' };
}

/** "01", "02" … as the list numbers its demands. */
export const demandNumber = (n: number) => String(n).padStart(2, '0');
