import { env } from 'cloudflare:workers';
import { t, localize, type Lang } from '../i18n';
import { mediaUrl } from './media';
import { SLUG } from './form-utils';

export type AlbumRow = {
  id: number;
  slug: string;
  album_date: string;
  title_en: string;
  title_hi: string;
  description_en: string;
  description_hi: string;
  updated_at: string;
  photo_count: number;
  cover_thumb: string | null;
  cover_width: number | null;
  cover_height: number | null;
};

export type PhotoRow = {
  id: number;
  image_key: string;
  thumb_key: string;
  width: number | null;
  height: number | null;
  caption_en: string;
  caption_hi: string;
  sort_order: number;
  /** Photos of the news album only: the photo's own description, and its article's address. */
  alt_en?: string;
  alt_hi?: string;
  news_slug?: string;
};

export const ALBUMS_PER_PAGE = 24;

/**
 * Album columns plus its photo count and cover: the chosen cover photo if it still belongs to the album,
 * otherwise the first photo.
 */
export const ALBUM_SELECT = `
  SELECT a.id, a.slug, a.album_date, a.title_en, a.title_hi, a.description_en, a.description_hi, a.updated_at,
         (SELECT COUNT(*) FROM photos p WHERE p.album_id = a.id) AS photo_count,
         c.thumb_key AS cover_thumb, c.width AS cover_width, c.height AS cover_height
    FROM albums a
    LEFT JOIN photos c ON c.id = COALESCE(
      (SELECT id FROM photos WHERE id = a.cover_photo_id AND album_id = a.id),
      (SELECT id FROM photos WHERE album_id = a.id ORDER BY sort_order, id LIMIT 1))`;

// Visitors only see published albums that have at least one photo.
const VISIBLE = `a.published = 1 AND EXISTS (SELECT 1 FROM photos WHERE album_id = a.id)`;

/**
 * The news album: every published news article's photo, gathered automatically, at /gallery/news.
 * It has no row in the albums table; its title and text come from the translations, its date is the
 * newest article with a photo, and it sorts among the real albums by that date.
 */
export const NEWS_ALBUM_SLUG = 'news';
const NEWS_WITH_PHOTO = `n.published = 1 AND n.cover_key != ''`;
const NEWS_ALBUM_SELECT = `
  SELECT * FROM (
    SELECT 0 AS id, '${NEWS_ALBUM_SLUG}' AS slug, MAX(n.news_date) AS album_date, '' AS title_en, '' AS title_hi,
           '' AS description_en, '' AS description_hi, MAX(n.updated_at) AS updated_at, COUNT(*) AS photo_count,
           (SELECT n2.cover_key FROM news n2 WHERE n2.published = 1 AND n2.cover_key != '' ORDER BY n2.news_date DESC, n2.id DESC LIMIT 1) AS cover_thumb,
           (SELECT n2.cover_width FROM news n2 WHERE n2.published = 1 AND n2.cover_key != '' ORDER BY n2.news_date DESC, n2.id DESC LIMIT 1) AS cover_width,
           (SELECT n2.cover_height FROM news n2 WHERE n2.published = 1 AND n2.cover_key != '' ORDER BY n2.news_date DESC, n2.id DESC LIMIT 1) AS cover_height
      FROM news n WHERE ${NEWS_WITH_PHOTO}
  ) WHERE photo_count > 0`;

/** Real albums and the news album, newest first. */
const ALL_ALBUMS = `SELECT * FROM (${ALBUM_SELECT} WHERE ${VISIBLE} UNION ALL ${NEWS_ALBUM_SELECT})`;

export async function listPublishedAlbums(page: number, perPage = ALBUMS_PER_PAGE) {
  const [rows, count] = await env.DB.batch([
    env.DB.prepare(`${ALL_ALBUMS} ORDER BY album_date DESC, id DESC LIMIT ?1 OFFSET ?2`)
      .bind(perPage, (page - 1) * perPage),
    env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM albums a WHERE ${VISIBLE}) + EXISTS (SELECT 1 FROM news n WHERE ${NEWS_WITH_PHOTO}) AS n`,
    ),
  ]);
  const total = (count.results[0] as { n: number } | undefined)?.n ?? 0;
  return { items: rows.results as AlbumRow[], total, pages: Math.max(1, Math.ceil(total / perPage)) };
}

export async function latestAlbums(limit: number, excludeSlug = ''): Promise<AlbumRow[]> {
  const { results } = await env.DB.prepare(
    `${ALL_ALBUMS} WHERE slug != ?2 ORDER BY album_date DESC, id DESC LIMIT ?1`,
  )
    .bind(limit, excludeSlug)
    .all<AlbumRow>();
  return results;
}

/** A visible album and its photos in order, or null. */
export async function getPublishedAlbum(slug: string): Promise<{ album: AlbumRow; photos: PhotoRow[] } | null> {
  if (!SLUG.test(slug)) return null;
  if (slug === NEWS_ALBUM_SLUG) {
    const album = await env.DB.prepare(NEWS_ALBUM_SELECT).first<AlbumRow>();
    return album ? { album, photos: await listNewsPhotos() } : null;
  }
  const album = await env.DB.prepare(`${ALBUM_SELECT} WHERE a.slug = ?1 AND ${VISIBLE}`).bind(slug).first<AlbumRow>();
  if (!album) return null;
  return { album, photos: await listAlbumPhotos(album.id) };
}

/** The news album's photos: each article's photo, newest article first, captioned with its headline. */
async function listNewsPhotos(): Promise<PhotoRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT n.id, n.cover_key AS image_key, n.cover_key AS thumb_key, n.cover_width AS width, n.cover_height AS height,
            n.title_en AS caption_en, n.title_hi AS caption_hi, 0 AS sort_order,
            n.cover_alt_en AS alt_en, n.cover_alt_hi AS alt_hi, n.slug AS news_slug
       FROM news n WHERE ${NEWS_WITH_PHOTO} ORDER BY n.news_date DESC, n.id DESC LIMIT 500`,
  ).all<PhotoRow>();
  return results;
}

export async function listAlbumPhotos(albumId: number): Promise<PhotoRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT id, image_key, thumb_key, width, height, caption_en, caption_hi, sort_order
       FROM photos WHERE album_id = ?1 ORDER BY sort_order, id`,
  )
    .bind(albumId)
    .all<PhotoRow>();
  return results;
}

export type LocalizedAlbum = {
  slug: string;
  date: string;
  title: string;
  titleLang: Lang;
  description: string;
  descriptionLang: Lang;
  count: number;
  cover: { src: string; width: number | null; height: number | null } | null;
};

/** Pick the text for one language. Hindi falls back to English field by field. */
export function localizeAlbum(a: AlbumRow, lang: Lang): LocalizedAlbum {
  const hi = lang === 'hi';
  if (a.slug === NEWS_ALBUM_SLUG && a.id === 0) {
    return {
      slug: a.slug,
      date: a.album_date,
      title: t(lang, 'gallery.newsTitle'),
      titleLang: lang,
      description: t(lang, 'gallery.newsIntro'),
      descriptionLang: lang,
      count: a.photo_count,
      cover: a.cover_thumb ? { src: mediaUrl(a.cover_thumb), width: a.cover_width, height: a.cover_height } : null,
    };
  }
  const titleHi = hi && a.title_hi.trim() !== '';
  const descHi = hi && a.description_hi.trim() !== '';
  return {
    slug: a.slug,
    date: a.album_date,
    title: titleHi ? a.title_hi : a.title_en,
    titleLang: titleHi || !hi ? lang : 'en',
    description: descHi ? a.description_hi : a.description_en,
    descriptionLang: descHi || !hi ? lang : 'en',
    count: a.photo_count,
    cover: a.cover_thumb ? { src: mediaUrl(a.cover_thumb), width: a.cover_width, height: a.cover_height } : null,
  };
}

export type LocalizedPhoto = {
  id: number;
  src: string;
  thumb: string;
  width: number | null;
  height: number | null;
  caption: string;
  captionLang: Lang;
  /** Describes the photo for screen readers when it differs from the caption ('' = use the caption). */
  alt: string;
  /** News album: the article the photo comes from. */
  href: string;
};

export function localizePhoto(p: PhotoRow, lang: Lang): LocalizedPhoto {
  const captionHi = lang === 'hi' && p.caption_hi.trim() !== '';
  return {
    id: p.id,
    src: mediaUrl(p.image_key),
    thumb: mediaUrl(p.thumb_key),
    width: p.width,
    height: p.height,
    caption: captionHi ? p.caption_hi : p.caption_en,
    captionLang: captionHi || lang === 'en' ? lang : 'en',
    alt: (lang === 'hi' && p.alt_hi?.trim()) || p.alt_en?.trim() || '',
    href: p.news_slug ? localize(lang, `/news/${p.news_slug}`) : '',
  };
}
