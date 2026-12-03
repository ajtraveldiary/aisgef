import { env } from 'cloudflare:workers';
import type { Lang } from '../i18n';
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

export async function listPublishedAlbums(page: number, perPage = ALBUMS_PER_PAGE) {
  const [rows, count] = await env.DB.batch([
    env.DB.prepare(`${ALBUM_SELECT} WHERE ${VISIBLE} ORDER BY a.album_date DESC, a.id DESC LIMIT ?1 OFFSET ?2`)
      .bind(perPage, (page - 1) * perPage),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM albums a WHERE ${VISIBLE}`),
  ]);
  const total = (count.results[0] as { n: number } | undefined)?.n ?? 0;
  return { items: rows.results as AlbumRow[], total, pages: Math.max(1, Math.ceil(total / perPage)) };
}

export async function latestAlbums(limit: number, excludeSlug = ''): Promise<AlbumRow[]> {
  const { results } = await env.DB.prepare(
    `${ALBUM_SELECT} WHERE ${VISIBLE} AND a.slug != ?2 ORDER BY a.album_date DESC, a.id DESC LIMIT ?1`,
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
};

/** Pick the text for one language. Hindi falls back to English field by field. */
export function localizeAlbum(a: AlbumRow, lang: Lang): LocalizedAlbum {
  const hi = lang === 'hi';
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
