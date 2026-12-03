import { env } from 'cloudflare:workers';
import type { Lang } from '../i18n';

export type PageRow = {
  slug: string;
  title_en: string;
  title_hi: string;
  intro_en: string;
  intro_hi: string;
  body_en: string;
  body_hi: string;
  menu_order: number;
  updated_at: string;
};

export type PageLink = Pick<PageRow, 'slug' | 'title_en' | 'title_hi'>;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A published page, or null when the slug is unknown, malformed or a draft. */
export async function getPage(slug: string): Promise<PageRow | null> {
  if (!SLUG.test(slug)) return null;
  return env.DB.prepare(
    `SELECT slug, title_en, title_hi, intro_en, intro_hi, body_en, body_hi, menu_order, updated_at
       FROM pages WHERE slug = ?1 AND published = 1`,
  )
    .bind(slug)
    .first<PageRow>();
}

/** Published pages in menu order, for section navigation. */
export async function listPages(): Promise<PageLink[]> {
  const { results } = await env.DB.prepare(
    `SELECT slug, title_en, title_hi FROM pages WHERE published = 1 ORDER BY menu_order, title_en`,
  ).all<PageLink>();
  return results;
}

/** Pick the text for one language. Hindi falls back to English field by field. */
export function localizePage(page: PageRow, lang: Lang) {
  const hi = lang === 'hi';
  const hasHindiBody = page.body_hi.trim() !== '';
  return {
    title: (hi && page.title_hi) || page.title_en,
    otherTitle: hi ? page.title_en : page.title_hi,
    intro: (hi && page.intro_hi) || page.intro_en,
    body: hi && hasHindiBody ? page.body_hi : page.body_en,
    /** Language the body is actually written in (differs from `lang` when falling back). */
    bodyLang: (hi && !hasHindiBody ? 'en' : lang) as Lang,
    updatedAt: page.updated_at,
  };
}
