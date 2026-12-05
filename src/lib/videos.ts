import { env } from 'cloudflare:workers';
import type { Lang } from '../i18n';
import { SLUG } from './form-utils';

export type VideoRow = {
  id: number;
  youtube_id: string;
  video_date: string;
  title_en: string;
  title_hi: string;
  description_en: string;
  description_hi: string;
  category_id: number | null;
  has_maxres: number;
  /** 1 = vertical (a Short, or a video filmed upright), 0 = wide, null = not known yet. */
  is_vertical: number | null;
  updated_at: string;
  category_slug: string | null;
  category_en: string | null;
  category_hi: string | null;
};

export type CategoryRow = {
  id: number;
  slug: string;
  name_en: string;
  name_hi: string;
  sort_order: number;
};

export const VIDEOS_PER_PAGE = 24;
export const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export const VIDEO_SELECT = `
  SELECT v.id, v.youtube_id, v.video_date, v.title_en, v.title_hi, v.description_en, v.description_hi,
         v.category_id, v.has_maxres, v.is_vertical, v.updated_at,
         c.slug AS category_slug, c.name_en AS category_en, c.name_hi AS category_hi
    FROM videos v
    LEFT JOIN video_categories c ON c.id = v.category_id`;

/** One page of published videos, newest first, optionally in one category. */
export async function listPublishedVideos(page: number, categoryId: number | null = null, perPage = VIDEOS_PER_PAGE) {
  const where = `v.published = 1 AND (?3 IS NULL OR v.category_id = ?3)`;
  const [rows, count] = await env.DB.batch([
    env.DB.prepare(`${VIDEO_SELECT} WHERE ${where} ORDER BY v.video_date DESC, v.id DESC LIMIT ?1 OFFSET ?2`)
      .bind(perPage, (page - 1) * perPage, categoryId),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM videos v WHERE v.published = 1 AND (?1 IS NULL OR v.category_id = ?1)`)
      .bind(categoryId),
  ]);
  const total = (count.results[0] as { n: number } | undefined)?.n ?? 0;
  return { items: rows.results as VideoRow[], total, pages: Math.max(1, Math.ceil(total / perPage)) };
}

export async function latestVideos(limit: number): Promise<VideoRow[]> {
  const { results } = await env.DB.prepare(
    `${VIDEO_SELECT} WHERE v.published = 1 ORDER BY v.video_date DESC, v.id DESC LIMIT ?1`,
  )
    .bind(limit)
    .all<VideoRow>();
  return results;
}

/** Categories that hold at least one published video, in the admin's order. */
export async function listVisibleCategories(): Promise<CategoryRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT c.id, c.slug, c.name_en, c.name_hi, c.sort_order FROM video_categories c
      WHERE EXISTS (SELECT 1 FROM videos v WHERE v.category_id = c.id AND v.published = 1)
      ORDER BY c.sort_order, c.name_en`,
  ).all<CategoryRow>();
  return results;
}

/** Read ?category=slug. Returns undefined when absent, null when it doesn't match a visible category. */
export function categoryFromUrl(url: URL, categories: CategoryRow[]): CategoryRow | null | undefined {
  const raw = url.searchParams.get('category');
  if (raw === null) return undefined;
  if (!SLUG.test(raw)) return null;
  return categories.find((c) => c.slug === raw) ?? null;
}

export function categoryName(c: Pick<CategoryRow, 'name_en' | 'name_hi'>, lang: Lang): { name: string; nameLang: Lang } {
  const useHindi = lang === 'hi' && c.name_hi.trim() !== '';
  return { name: useHindi ? c.name_hi : c.name_en, nameLang: useHindi || lang === 'en' ? lang : 'en' };
}

export type Thumb = { src: string; srcset: string };

/**
 * YouTube serves thumbnails for every video at fixed addresses. mqdefault is 16:9 (320 px);
 * hqdefault is 4:3 with black bars that object-fit: cover crops away; maxresdefault (1280 px)
 * exists only for HD uploads, which is checked when the video is saved.
 */
export function youtubeThumb(id: string, hasMaxres: boolean): Thumb {
  const base = `https://i.ytimg.com/vi/${id}`;
  const sizes = [`${base}/mqdefault.jpg 320w`, `${base}/hqdefault.jpg 480w`];
  if (hasMaxres) sizes.push(`${base}/maxresdefault.jpg 1280w`);
  return { src: `${base}/hqdefault.jpg`, srcset: sizes.join(', ') };
}

export function watchUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}

export type LocalizedVideo = {
  id: string;
  date: string;
  title: string;
  titleLang: Lang;
  description: string;
  descriptionLang: Lang;
  category: { slug: string; name: string; nameLang: Lang } | null;
  thumb: Thumb;
  watch: string;
  vertical: boolean;
};

/** Pick the text for one language. Hindi falls back to English field by field. */
export function localizeVideo(v: VideoRow, lang: Lang): LocalizedVideo {
  const hi = lang === 'hi';
  const titleHi = hi && v.title_hi.trim() !== '';
  const descHi = hi && v.description_hi.trim() !== '';
  return {
    id: v.youtube_id,
    date: v.video_date,
    title: titleHi ? v.title_hi : v.title_en,
    // Titles from a YouTube channel may be in Hindi even in the English field.
    titleLang: titleHi ? lang : /[\u0900-\u097F]/.test(v.title_en) ? 'hi' : hi ? 'en' : lang,
    description: descHi ? v.description_hi : v.description_en,
    descriptionLang: descHi || !hi ? lang : 'en',
    category: v.category_slug
      ? { slug: v.category_slug, ...categoryName({ name_en: v.category_en ?? '', name_hi: v.category_hi ?? '' }, lang) }
      : null,
    thumb: youtubeThumb(v.youtube_id, v.has_maxres === 1),
    watch: watchUrl(v.youtube_id),
    vertical: v.is_vertical === 1,
  };
}
