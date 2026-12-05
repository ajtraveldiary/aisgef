import { env } from 'cloudflare:workers';
import { localize, type Lang } from '../i18n';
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
  /** In visitors' lists: 'news' = one news article's photo, shown in the gallery beside the albums. */
  kind?: 'album' | 'news';
  cover_alt_en?: string;
  cover_alt_hi?: string;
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
 * News photos: every published article's photo also shows in the gallery, as its own item beside the albums,
 * dated by the article. It opens full-screen there, with the headline and a link to the article.
 * Its id is the article's id made negative, so it can't be mistaken for an album.
 */
const NEWS_PHOTOS = `
  SELECT -n.id AS id, n.slug, n.news_date AS album_date, n.title_en, n.title_hi, '' AS description_en, '' AS description_hi,
         n.updated_at, 1 AS photo_count, n.cover_key AS cover_thumb, n.cover_width, n.cover_height,
         'news' AS kind, n.cover_alt_en, n.cover_alt_hi
    FROM news n WHERE n.published = 1 AND n.cover_key != ''`;

/** Albums and news photos, for visitors' lists. */
const GALLERY_ITEMS = `SELECT * FROM (
  SELECT x.*, 'album' AS kind, '' AS cover_alt_en, '' AS cover_alt_hi FROM (${ALBUM_SELECT} WHERE ${VISIBLE}) x
  UNION ALL ${NEWS_PHOTOS})`;

export async function listPublishedAlbums(page: number, perPage = ALBUMS_PER_PAGE) {
  const [rows, count] = await env.DB.batch([
    env.DB.prepare(`${GALLERY_ITEMS} ORDER BY album_date DESC, id DESC LIMIT ?1 OFFSET ?2`)
      .bind(perPage, (page - 1) * perPage),
    env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM albums a WHERE ${VISIBLE}) + (SELECT COUNT(*) FROM news WHERE published = 1 AND cover_key != '') AS n`,
    ),
  ]);
  const total = (count.results[0] as { n: number } | undefined)?.n ?? 0;
  return { items: rows.results as AlbumRow[], total, pages: Math.max(1, Math.ceil(total / perPage)) };
}

/** The newest albums and news photos (homepage); albumsOnly leaves the news photos out ("More albums"). */
export async function latestAlbums(limit: number, excludeSlug = '', albumsOnly = false): Promise<AlbumRow[]> {
  const { results } = await env.DB.prepare(
    `${GALLERY_ITEMS} WHERE slug != ?2 ${albumsOnly ? `AND kind = 'album'` : ''} ORDER BY album_date DESC, id DESC LIMIT ?1`,
  )
    .bind(limit, excludeSlug)
    .all<AlbumRow>();
  return results;
}

/** A visible album and its photos in order, or null. */
export async function getPublishedAlbum(slug: string): Promise<{ album: AlbumRow; photos: PhotoRow[] } | null> {
  if (!SLUG.test(slug)) return null;
  const album = await env.DB.prepare(`${ALBUM_SELECT} WHERE a.slug = ?1 AND ${VISIBLE}`).bind(slug).first<AlbumRow>();
  if (!album) return null;
  return { album, photos: await listAlbumPhotos(album.id) };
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
  /** A news photo: its article, and a description of the photo for screen readers. Null for an album. */
  news: { href: string; alt: string } | null;
  /** Where the item leads: the album page, or (news photo, without the viewer) the article. */
  href: string;
};

/** Pick the text for one language. Hindi falls back to English field by field. */
export function localizeAlbum(a: AlbumRow, lang: Lang): LocalizedAlbum {
  const hi = lang === 'hi';
  const isNews = a.kind === 'news';
  const articleHref = localize(lang, `/news/${a.slug}`);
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
    news: isNews ? { href: articleHref, alt: (hi && a.cover_alt_hi?.trim()) || a.cover_alt_en?.trim() || '' } : null,
    href: isNews ? articleHref : localize(lang, `/gallery/${a.slug}`),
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
  };
}
