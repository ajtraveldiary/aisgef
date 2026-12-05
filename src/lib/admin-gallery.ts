import { env } from 'cloudflare:workers';
import { ALBUM_SELECT, NEWS_ALBUM_SLUG, listAlbumPhotos, type AlbumRow, type PhotoRow } from './gallery';
import { storeImage, deleteMediaMany } from './media';
import { SLUG, SLUG_MAX, slugify, isRealDate, readDimension } from './form-utils';

export type AdminAlbumRow = AlbumRow & {
  published: number;
  cover_photo_id: number | null;
  updated_by: string;
};

export type AlbumInput = {
  slug: string;
  album_date: string;
  title_en: string;
  title_hi: string;
  description_en: string;
  description_hi: string;
  published: number;
};

export type AlbumFieldErrors = Partial<Record<keyof AlbumInput, string>>;

export const MAX_PHOTOS_PER_ALBUM = 500;
const LIMITS = { title: 200, description: 1000, caption: 300 };

const ADMIN_SELECT = ALBUM_SELECT.replace(
  'a.updated_at,',
  'a.updated_at, a.published, a.cover_photo_id, a.updated_by,',
);

export async function listAllAlbums(): Promise<AdminAlbumRow[]> {
  const { results } = await env.DB.prepare(
    `${ADMIN_SELECT} ORDER BY a.album_date DESC, a.id DESC LIMIT 500`,
  ).all<AdminAlbumRow>();
  return results;
}

export async function countAlbums(): Promise<{ total: number; drafts: number; photos: number }> {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS total, COALESCE(SUM(published = 0), 0) AS drafts, (SELECT COUNT(*) FROM photos) AS photos FROM albums`,
  ).first<{ total: number; drafts: number; photos: number }>();
  return row ?? { total: 0, drafts: 0, photos: 0 };
}

export async function getAlbumForEdit(slug: string): Promise<AdminAlbumRow | null> {
  if (!SLUG.test(slug)) return null;
  return env.DB.prepare(`${ADMIN_SELECT} WHERE a.slug = ?1`).bind(slug).first<AdminAlbumRow>();
}

export { listAlbumPhotos };

/** Read, trim and validate the album details form. */
export async function parseAlbumForm(
  form: FormData,
  mode: 'create' | 'edit',
  existing?: AdminAlbumRow,
): Promise<{ input: AlbumInput; errors: AlbumFieldErrors }> {
  const text = (name: string) => String(form.get(name) ?? '').trim();
  const errors: AlbumFieldErrors = {};
  const input: AlbumInput = {
    slug: mode === 'create' ? text('slug').toLowerCase() : existing!.slug,
    album_date: text('album_date'),
    title_en: text('title_en'),
    title_hi: text('title_hi'),
    description_en: text('description_en'),
    description_hi: text('description_hi'),
    published: form.get('published') === 'on' ? 1 : 0,
  };

  if (mode === 'create') {
    if (!input.slug) input.slug = slugify(input.title_en);
    if (!input.slug) errors.slug = 'Enter a web address in English letters, for example "national-convention-2026".';
    else if (input.slug.length > SLUG_MAX || !SLUG.test(input.slug)) {
      errors.slug = 'Use only lowercase English letters, numbers and single hyphens, for example "national-convention-2026".';
    } else if (input.slug === NEWS_ALBUM_SLUG) {
      errors.slug = `/gallery/${NEWS_ALBUM_SLUG} is kept for the photos from news articles. Choose another address.`;
    } else if (await getAlbumForEdit(input.slug)) {
      errors.slug = `Another album already uses /gallery/${input.slug}. Change the address a little, for example by adding the year.`;
    }
  }

  if (!input.title_en) errors.title_en = 'Enter the English album title.';
  else if (input.title_en.length > LIMITS.title) errors.title_en = `Keep the title under ${LIMITS.title} characters.`;
  if (input.title_hi.length > LIMITS.title) errors.title_hi = `Keep the title under ${LIMITS.title} characters.`;
  if (input.description_en.length > LIMITS.description) errors.description_en = `Keep the description under ${LIMITS.description} characters.`;
  if (input.description_hi.length > LIMITS.description) errors.description_hi = `Keep the description under ${LIMITS.description} characters.`;
  if (!isRealDate(input.album_date)) errors.album_date = 'Enter a real date.';

  return { input, errors };
}

export async function createAlbum(input: AlbumInput, email: string): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO albums (slug, album_date, title_en, title_hi, description_en, description_hi, published, updated_by)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`,
  )
    .bind(input.slug, input.album_date, input.title_en, input.title_hi, input.description_en, input.description_hi, input.published, email)
    .run();
}

export async function updateAlbum(album: AdminAlbumRow, input: AlbumInput, email: string): Promise<void> {
  await env.DB.prepare(
    `UPDATE albums SET album_date = ?2, title_en = ?3, title_hi = ?4, description_en = ?5, description_hi = ?6,
            published = ?7, updated_at = datetime('now'), updated_by = ?8
      WHERE id = ?1`,
  )
    .bind(album.id, input.album_date, input.title_en, input.title_hi, input.description_en, input.description_hi, input.published, email)
    .run();
}

function touchAlbum(albumId: number, email: string) {
  return env.DB.prepare(`UPDATE albums SET updated_at = datetime('now'), updated_by = ?2 WHERE id = ?1`).bind(albumId, email);
}

export type UploadOutcome =
  | { ok: true; photo: PhotoRow }
  | { ok: false; status: number; error: string };

/**
 * Store one uploaded photo (full size + optional small version made by the browser) and add it
 * to the end of the album.
 */
export async function addPhoto(album: AdminAlbumRow, form: FormData, email: string): Promise<UploadOutcome> {
  const full = form.get('photo');
  const small = form.get('thumb');
  if (!(full instanceof File) || full.size === 0) return { ok: false, status: 400, error: 'No photo was received.' };
  if (album.photo_count >= MAX_PHOTOS_PER_ALBUM) {
    return { ok: false, status: 409, error: `An album can hold up to ${MAX_PHOTOS_PER_ALBUM} photos. Start a new album.` };
  }

  const stored = await storeImage(full, 'gallery');
  if (!stored.ok) return { ok: false, status: 415, error: stored.error };
  let thumbKey = stored.key;
  if (small instanceof File && small.size > 0) {
    const thumb = await storeImage(small, 'gallery');
    if (thumb.ok) thumbKey = thumb.key;
  }

  const photo = await env.DB.prepare(
    `INSERT INTO photos (album_id, image_key, thumb_key, width, height, sort_order)
     VALUES (?1, ?2, ?3, ?4, ?5, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM photos WHERE album_id = ?1))
     RETURNING id, image_key, thumb_key, width, height, caption_en, caption_hi, sort_order`,
  )
    .bind(album.id, stored.key, thumbKey, readDimension(form.get('width')), readDimension(form.get('height')))
    .first<PhotoRow>();
  await touchAlbum(album.id, email).run();
  return { ok: true, photo: photo! };
}

export type PhotoErrors = Record<number, string>;

/**
 * Save the photo manager form: order (the order the photo ids arrive in), captions,
 * the cover choice and photos ticked for deletion.
 */
export async function savePhotos(
  album: AdminAlbumRow,
  form: FormData,
  email: string,
): Promise<{ errors: PhotoErrors; deleted: number }> {
  const photos = await listAlbumPhotos(album.id);
  const byId = new Map(photos.map((p) => [p.id, p]));
  const order = form.getAll('photo_id').map((v) => Number(v)).filter((id) => byId.has(id));
  // Photos missing from the form (e.g. uploaded in another tab meanwhile) keep their place at the end.
  for (const p of photos) if (!order.includes(p.id)) order.push(p.id);

  const errors: PhotoErrors = {};
  const updates: D1PreparedStatement[] = [];
  const removed: PhotoRow[] = [];
  let position = 0;
  for (const id of order) {
    if (form.get(`delete_${id}`) === 'on') {
      removed.push(byId.get(id)!);
      continue;
    }
    const captionEn = String(form.get(`caption_en_${id}`) ?? byId.get(id)!.caption_en).trim();
    const captionHi = String(form.get(`caption_hi_${id}`) ?? byId.get(id)!.caption_hi).trim();
    if (captionEn.length > LIMITS.caption || captionHi.length > LIMITS.caption) {
      errors[id] = `Keep captions under ${LIMITS.caption} characters.`;
    }
    position += 1;
    updates.push(
      env.DB.prepare(`UPDATE photos SET caption_en = ?2, caption_hi = ?3, sort_order = ?4 WHERE id = ?1 AND album_id = ?5`)
        .bind(id, captionEn, captionHi, position, album.id),
    );
  }
  if (Object.keys(errors).length > 0) return { errors, deleted: 0 };

  const coverRaw = Number(form.get('cover') ?? 0);
  const cover = byId.has(coverRaw) && !removed.some((p) => p.id === coverRaw) ? coverRaw : null;

  await env.DB.batch([
    ...updates,
    ...removed.map((p) => env.DB.prepare(`DELETE FROM photos WHERE id = ?1 AND album_id = ?2`).bind(p.id, album.id)),
    env.DB.prepare(`UPDATE albums SET cover_photo_id = ?2 WHERE id = ?1`).bind(album.id, cover),
    touchAlbum(album.id, email),
  ]);
  await deleteMediaMany(removed.flatMap((p) => [p.image_key, p.thumb_key]));
  return { errors: {}, deleted: removed.length };
}

export async function deleteAlbum(album: AdminAlbumRow): Promise<void> {
  const photos = await listAlbumPhotos(album.id);
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM photos WHERE album_id = ?1`).bind(album.id),
    env.DB.prepare(`DELETE FROM albums WHERE id = ?1`).bind(album.id),
  ]);
  await deleteMediaMany(photos.flatMap((p) => [p.image_key, p.thumb_key]));
}
