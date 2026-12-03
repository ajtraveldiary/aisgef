import { env } from 'cloudflare:workers';
import { sanitizeHtml, isEmptyHtml } from './sanitize';
import { NEWS_SLUG, type NewsRow } from './news';
import { storeImage, deleteMedia } from './media';

export type AdminNewsRow = NewsRow & { published: number; created_at: string; updated_by: string };

export type NewsInput = {
  slug: string;
  news_date: string;
  title_en: string;
  title_hi: string;
  summary_en: string;
  summary_hi: string;
  body_en: string;
  body_hi: string;
  cover_alt_en: string;
  cover_alt_hi: string;
  published: number;
};

export type NewsFieldErrors = Partial<Record<keyof NewsInput | 'cover', string>>;

export type CoverChange =
  | { kind: 'keep' }
  | { kind: 'remove' }
  | { kind: 'replace'; file: File; width: number | null; height: number | null };

const LIMITS = { title: 200, summary: 320, alt: 250, body: 200_000, slug: 80 };

/** Today's date in India, as YYYY-MM-DD. */
export function todayInIndia(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

/** "Strike on 16 December!" -> "strike-on-16-december". Returns '' when nothing usable is left. */
export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, LIMITS.slug)
    .replace(/-+$/, '');
}

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value) && d.getUTCFullYear() >= 1950;
}

export type AdminNewsListRow = Pick<
  AdminNewsRow,
  'id' | 'slug' | 'news_date' | 'title_en' | 'title_hi' | 'cover_key' | 'published' | 'updated_at' | 'updated_by'
> & { has_hindi: number };

export async function listAllNews(): Promise<AdminNewsListRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT id, slug, news_date, title_en, title_hi, cover_key, published, updated_at, updated_by,
            (TRIM(title_hi) != '' AND (TRIM(body_hi) != '' OR TRIM(body_en) = '')) AS has_hindi
       FROM news ORDER BY news_date DESC, id DESC LIMIT 500`,
  ).all<AdminNewsListRow>();
  return results;
}

export async function countNews(): Promise<{ total: number; drafts: number }> {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS total, COALESCE(SUM(published = 0), 0) AS drafts FROM news`,
  ).first<{ total: number; drafts: number }>();
  return row ?? { total: 0, drafts: 0 };
}

export async function getNewsForEdit(slug: string): Promise<AdminNewsRow | null> {
  if (!NEWS_SLUG.test(slug)) return null;
  return env.DB.prepare(`SELECT * FROM news WHERE slug = ?1`).bind(slug).first<AdminNewsRow>();
}

function readDimension(value: FormDataEntryValue | null): number | null {
  const n = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(n) && n > 0 && n <= 20_000 ? n : null;
}

/** Read, trim, sanitise and validate the news form. The cover file is checked but not stored here. */
export async function parseNewsForm(
  form: FormData,
  mode: 'create' | 'edit',
  existing?: AdminNewsRow,
): Promise<{ input: NewsInput; errors: NewsFieldErrors; cover: CoverChange }> {
  const text = (name: string) => String(form.get(name) ?? '').trim();
  const errors: NewsFieldErrors = {};
  // Bodies come from the editor's script; if it never loaded, keep what was stored.
  const body = async (name: 'body_en' | 'body_hi') =>
    form.has(name) ? sanitizeHtml(String(form.get(name))) : (existing?.[name] ?? '');

  const input: NewsInput = {
    slug: mode === 'create' ? text('slug').toLowerCase() : existing!.slug,
    news_date: text('news_date'),
    title_en: text('title_en'),
    title_hi: text('title_hi'),
    summary_en: text('summary_en'),
    summary_hi: text('summary_hi'),
    body_en: await body('body_en'),
    body_hi: await body('body_hi'),
    cover_alt_en: text('cover_alt_en'),
    cover_alt_hi: text('cover_alt_hi'),
    published: form.get('published') === 'on' ? 1 : 0,
  };
  if (isEmptyHtml(input.body_en)) input.body_en = '';
  if (isEmptyHtml(input.body_hi)) input.body_hi = '';

  const file = form.get('cover');
  let cover: CoverChange = { kind: 'keep' };
  if (file instanceof File && file.size > 0) {
    cover = { kind: 'replace', file, width: readDimension(form.get('cover_width')), height: readDimension(form.get('cover_height')) };
  } else if (form.get('remove_cover') === 'on') {
    cover = { kind: 'remove' };
  }
  const willHaveCover = cover.kind === 'replace' || (cover.kind === 'keep' && !!existing?.cover_key);

  if (mode === 'create') {
    if (!input.slug) input.slug = slugify(input.title_en);
    if (!input.slug) errors.slug = 'Enter a web address in English letters, for example "protest-day-16-december".';
    else if (input.slug.length > LIMITS.slug || !NEWS_SLUG.test(input.slug)) {
      errors.slug = 'Use only lowercase English letters, numbers and single hyphens, for example "protest-day-16-december".';
    } else if (await getNewsForEdit(input.slug)) {
      errors.slug = `Another article already uses /news/${input.slug}. Change the address a little, for example by adding the year.`;
    }
  }

  if (!input.title_en) errors.title_en = 'Enter the English headline.';
  else if (input.title_en.length > LIMITS.title) errors.title_en = `Keep the headline under ${LIMITS.title} characters.`;
  if (input.title_hi.length > LIMITS.title) errors.title_hi = `Keep the headline under ${LIMITS.title} characters.`;
  if (input.summary_en.length > LIMITS.summary) errors.summary_en = `Keep the summary under ${LIMITS.summary} characters.`;
  if (input.summary_hi.length > LIMITS.summary) errors.summary_hi = `Keep the summary under ${LIMITS.summary} characters.`;
  if (input.body_en.length > LIMITS.body) errors.body_en = 'The English text is too long to save.';
  if (input.body_hi.length > LIMITS.body) errors.body_hi = 'The Hindi text is too long to save.';
  if (!isRealDate(input.news_date)) errors.news_date = 'Enter a real date.';
  if (input.cover_alt_en.length > LIMITS.alt) errors.cover_alt_en = `Keep the description under ${LIMITS.alt} characters.`;
  if (input.cover_alt_hi.length > LIMITS.alt) errors.cover_alt_hi = `Keep the description under ${LIMITS.alt} characters.`;
  if (willHaveCover && !input.cover_alt_en && !errors.cover_alt_en) {
    errors.cover_alt_en = 'Describe the photo in a few words, for people who can’t see it.';
  }
  if (!input.body_en && !input.summary_en && input.published) {
    errors.body_en = 'Write the article (or at least a summary) before publishing it.';
  }

  return { input, errors, cover };
}

/** Store a new cover image if one was chosen. Returns the new key, or an error for the form. */
export async function applyCoverUpload(
  cover: CoverChange,
): Promise<{ ok: true; key: string | null } | { ok: false; error: string }> {
  if (cover.kind !== 'replace') return { ok: true, key: null };
  const stored = await storeImage(cover.file, 'news');
  return stored.ok ? { ok: true, key: stored.key } : stored;
}

export async function createNews(
  input: NewsInput,
  coverKey: string | null,
  size: { width: number | null; height: number | null },
  email: string,
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO news (slug, news_date, title_en, title_hi, summary_en, summary_hi, body_en, body_hi,
                       cover_key, cover_width, cover_height, cover_alt_en, cover_alt_hi, published, updated_by)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)`,
  )
    .bind(
      input.slug, input.news_date, input.title_en, input.title_hi, input.summary_en, input.summary_hi,
      input.body_en, input.body_hi, coverKey ?? '', coverKey ? size.width : null, coverKey ? size.height : null,
      input.cover_alt_en, input.cover_alt_hi, input.published, email,
    )
    .run();
}

/** Save an edit. `cover` decides whether the stored image is kept, removed or replaced by `newKey`. */
export async function updateNews(
  existing: AdminNewsRow,
  input: NewsInput,
  cover: CoverChange,
  newKey: string | null,
  email: string,
): Promise<void> {
  let key = existing.cover_key;
  let width = existing.cover_width;
  let height = existing.cover_height;
  if (cover.kind === 'remove') [key, width, height] = ['', null, null];
  if (cover.kind === 'replace' && newKey) [key, width, height] = [newKey, cover.width, cover.height];

  await env.DB.prepare(
    `UPDATE news SET news_date = ?2, title_en = ?3, title_hi = ?4, summary_en = ?5, summary_hi = ?6,
            body_en = ?7, body_hi = ?8, cover_key = ?9, cover_width = ?10, cover_height = ?11,
            cover_alt_en = ?12, cover_alt_hi = ?13, published = ?14,
            updated_at = datetime('now'), updated_by = ?15
      WHERE id = ?1`,
  )
    .bind(
      existing.id, input.news_date, input.title_en, input.title_hi, input.summary_en, input.summary_hi,
      input.body_en, input.body_hi, key, width, height,
      key ? input.cover_alt_en : '', key ? input.cover_alt_hi : '', input.published, email,
    )
    .run();

  // Only remove the old file once the database no longer points at it.
  if (existing.cover_key && existing.cover_key !== key) await deleteMedia(existing.cover_key);
}

export async function deleteNews(existing: AdminNewsRow): Promise<void> {
  await env.DB.prepare(`DELETE FROM news WHERE id = ?1`).bind(existing.id).run();
  await deleteMedia(existing.cover_key);
}
