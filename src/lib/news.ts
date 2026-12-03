import { env } from 'cloudflare:workers';
import type { Lang } from '../i18n';
import { mediaUrl } from './media';

export type NewsRow = {
  id: number;
  slug: string;
  news_date: string;
  title_en: string;
  title_hi: string;
  summary_en: string;
  summary_hi: string;
  body_en: string;
  body_hi: string;
  cover_key: string;
  cover_width: number | null;
  cover_height: number | null;
  cover_alt_en: string;
  cover_alt_hi: string;
  updated_at: string;
  org_id: number | null;
  /** Its affiliate organisation, when that is published. */
  org_short: string | null;
  org_slug: string | null;
  org_state: string | null;
};

/** The columns a news list needs (no bodies). */
export type NewsListRow = Omit<NewsRow, 'body_en' | 'body_hi'>;

export const NEWS_PER_PAGE = 12;
export const NEWS_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const LIST_COLUMNS = `id, slug, news_date, title_en, title_hi, summary_en, summary_hi,
  cover_key, cover_width, cover_height, cover_alt_en, cover_alt_hi, updated_at, org_id,
  (SELECT o.short_name FROM organisations o WHERE o.id = org_id AND o.published = 1) AS org_short,
  (SELECT o.slug FROM organisations o WHERE o.id = org_id AND o.published = 1) AS org_slug,
  (SELECT o.state FROM organisations o WHERE o.id = org_id AND o.published = 1) AS org_state`;

/** One page of published news, newest first, plus the total count for pagination. */
export async function listPublishedNews(page: number, perPage = NEWS_PER_PAGE) {
  const offset = (page - 1) * perPage;
  const [rows, count] = await env.DB.batch([
    env.DB.prepare(
      `SELECT ${LIST_COLUMNS} FROM news WHERE published = 1
        ORDER BY news_date DESC, id DESC LIMIT ?1 OFFSET ?2`,
    ).bind(perPage, offset),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM news WHERE published = 1`),
  ]);
  const total = (count.results[0] as { n: number } | undefined)?.n ?? 0;
  return { items: rows.results as NewsListRow[], total, pages: Math.max(1, Math.ceil(total / perPage)) };
}

/** The latest published news, optionally leaving one article out (for "More news"). */
export async function latestNews(limit: number, excludeSlug = ''): Promise<NewsListRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${LIST_COLUMNS} FROM news WHERE published = 1 AND slug != ?2
      ORDER BY news_date DESC, id DESC LIMIT ?1`,
  )
    .bind(limit, excludeSlug)
    .all<NewsListRow>();
  return results;
}

/** An organisation's latest published news. */
export async function listOrgNews(orgId: number, limit: number): Promise<NewsListRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${LIST_COLUMNS} FROM news WHERE published = 1 AND org_id = ?2 ORDER BY news_date DESC, id DESC LIMIT ?1`,
  )
    .bind(limit, orgId)
    .all<NewsListRow>();
  return results;
}

/** A published article, or null when the slug is unknown, malformed or a draft. */
export async function getPublishedNews(slug: string): Promise<NewsRow | null> {
  if (!NEWS_SLUG.test(slug)) return null;
  return env.DB.prepare(
    `SELECT ${LIST_COLUMNS}, body_en, body_hi FROM news WHERE slug = ?1 AND published = 1`,
  )
    .bind(slug)
    .first<NewsRow>();
}

export type LocalizedNews = {
  slug: string;
  date: string;
  title: string;
  /** Language the title is written in (English when the Hindi title is empty). */
  titleLang: Lang;
  summary: string;
  summaryLang: Lang;
  cover: { src: string; alt: string; width: number | null; height: number | null } | null;
  /** The affiliate organisation it is about, if any. */
  org: { name: string; href: string } | null;
};

/** Pick the text for one language. Hindi falls back to English field by field. */
export function localizeNews(item: NewsListRow, lang: Lang): LocalizedNews {
  const hi = lang === 'hi';
  const titleHi = hi && item.title_hi.trim() !== '';
  const summaryHi = hi && item.summary_hi.trim() !== '';
  return {
    slug: item.slug,
    date: item.news_date,
    title: titleHi ? item.title_hi : item.title_en,
    titleLang: titleHi || !hi ? lang : 'en',
    summary: summaryHi ? item.summary_hi : item.summary_en,
    summaryLang: summaryHi || !hi ? lang : 'en',
    cover: item.cover_key
      ? {
          src: mediaUrl(item.cover_key),
          alt: (hi && item.cover_alt_hi) || item.cover_alt_en,
          width: item.cover_width,
          height: item.cover_height,
        }
      : null,
    org: item.org_short && item.org_slug && item.org_state
      ? { name: item.org_short, href: `/affiliates/${item.org_state}/${item.org_slug}` }
      : null,
  };
}

/** The article body in one language, with the language it is actually written in. */
export function localizeNewsBody(item: NewsRow, lang: Lang): { body: string; bodyLang: Lang } {
  const useHindi = lang === 'hi' && item.body_hi.trim() !== '';
  return { body: useHindi ? item.body_hi : item.body_en, bodyLang: useHindi || lang === 'en' ? lang : 'en' };
}

/** Read ?page=N. Returns null for anything that isn't a whole number from 1 up. */
export function pageFromUrl(url: URL): number | null {
  const raw = url.searchParams.get('page');
  if (raw === null) return 1;
  if (!/^[1-9][0-9]{0,4}$/.test(raw)) return null;
  return Number(raw);
}
