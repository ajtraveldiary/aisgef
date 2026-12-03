import { env } from 'cloudflare:workers';
import { PUBLICATION_COLUMNS, type PublicationRow, type DocLang } from './publications';
import { storeImage, storePdf, deleteMedia, deleteMediaMany, mediaUrl } from './media';
import { SLUG, SLUG_MAX, slugify, isRealDate, readDimension } from './form-utils';
import { isStateCode, NATIONAL } from '../data/states';
import { readOrgField } from './admin-organisations';

export type AdminPublicationRow = PublicationRow & { published: number; updated_by: string };

export type PublicationInput = {
  slug: string;
  pub_date: string;
  title_en: string;
  title_hi: string;
  description_en: string;
  description_hi: string;
  doc_lang: DocLang;
  state: string;
  /** Affiliate organisation that published it; its state then wins over `state`. */
  org_id: number | null;
  allow_download: number;
  published: number;
};

export type PublicationFieldErrors = Partial<Record<keyof PublicationInput, string>>;

export const DOC_LANGS: { value: DocLang; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'Hindi' },
  { value: 'both', label: 'English and Hindi' },
];

const LIMITS = { title: 200, description: 1500 };
const MAX_PAGES = 5000;
const ADMIN_COLUMNS = `${PUBLICATION_COLUMNS}, published, updated_by`;

export async function listAllPublications(): Promise<AdminPublicationRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${ADMIN_COLUMNS} FROM publications WHERE magazine_id IS NULL ORDER BY pub_date DESC, id DESC LIMIT 1000`,
  ).all<AdminPublicationRow>();
  return results;
}

export async function countPublications(): Promise<{ total: number; drafts: number; missing: number }> {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS total, COALESCE(SUM(published = 0), 0) AS drafts, COALESCE(SUM(pdf_key = ''), 0) AS missing FROM publications`,
  ).first<{ total: number; drafts: number; missing: number }>();
  return row ?? { total: 0, drafts: 0, missing: 0 };
}

export async function getPublicationForEdit(slug: string): Promise<AdminPublicationRow | null> {
  if (!SLUG.test(slug)) return null;
  return env.DB.prepare(`SELECT ${ADMIN_COLUMNS} FROM publications WHERE slug = ?1`).bind(slug).first<AdminPublicationRow>();
}

/** Read, trim and validate the details form. */
export async function parsePublicationForm(
  form: FormData,
  mode: 'create' | 'edit',
  existing?: AdminPublicationRow,
): Promise<{ input: PublicationInput; errors: PublicationFieldErrors }> {
  const text = (name: string) => String(form.get(name) ?? '').trim();
  const errors: PublicationFieldErrors = {};
  const docLang = text('doc_lang');
  const state = text('state');
  const org = await readOrgField(form);
  const input: PublicationInput = {
    slug: mode === 'create' ? text('slug').toLowerCase() : existing!.slug,
    pub_date: text('pub_date'),
    title_en: text('title_en'),
    title_hi: text('title_hi'),
    description_en: text('description_en'),
    description_hi: text('description_hi'),
    doc_lang: DOC_LANGS.some((l) => l.value === docLang) ? (docLang as DocLang) : 'en',
    state: org.state ?? (isStateCode(state) ? state : NATIONAL),
    org_id: org.orgId,
    allow_download: form.get('allow_download') === 'on' ? 1 : 0,
    published: form.get('published') === 'on' ? 1 : 0,
  };

  if (mode === 'create') {
    if (!input.slug) input.slug = slugify(input.title_en);
    if (!input.slug) errors.slug = 'Enter a web address in English letters, for example "charter-of-demands-2026".';
    else if (input.slug.length > SLUG_MAX || !SLUG.test(input.slug)) {
      errors.slug = 'Use only lowercase English letters, numbers and single hyphens, for example "charter-of-demands-2026".';
    } else if (await getPublicationForEdit(input.slug)) {
      errors.slug = `Another publication already uses /publications/${input.slug}. Change the address a little, for example by adding the year.`;
    }
  }

  if (!input.title_en) errors.title_en = 'Enter the English title.';
  else if (input.title_en.length > LIMITS.title) errors.title_en = `Keep the title under ${LIMITS.title} characters.`;
  if (input.title_hi.length > LIMITS.title) errors.title_hi = `Keep the title under ${LIMITS.title} characters.`;
  if (input.description_en.length > LIMITS.description) errors.description_en = `Keep the description under ${LIMITS.description} characters.`;
  if (input.description_hi.length > LIMITS.description) errors.description_hi = `Keep the description under ${LIMITS.description} characters.`;
  if (!isRealDate(input.pub_date)) errors.pub_date = 'Enter a real date.';

  return { input, errors };
}

export async function createPublication(input: PublicationInput, email: string): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO publications (slug, pub_date, title_en, title_hi, description_en, description_hi, doc_lang, state, allow_download, published, updated_by, org_id)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)`,
  )
    .bind(input.slug, input.pub_date, input.title_en, input.title_hi, input.description_en, input.description_hi,
      input.doc_lang, input.state, input.allow_download, input.published, email, input.org_id)
    .run();
}

export async function updatePublication(pub: AdminPublicationRow, input: PublicationInput, email: string): Promise<void> {
  await env.DB.prepare(
    `UPDATE publications SET pub_date = ?2, title_en = ?3, title_hi = ?4, description_en = ?5, description_hi = ?6,
            doc_lang = ?7, state = ?8, allow_download = ?9, published = ?10, updated_at = datetime('now'), updated_by = ?11,
            org_id = ?12
      WHERE id = ?1`,
  )
    .bind(pub.id, input.pub_date, input.title_en, input.title_hi, input.description_en, input.description_hi,
      input.doc_lang, input.state, input.allow_download, input.published, email, input.org_id)
    .run();
}

export async function deletePublication(pub: AdminPublicationRow): Promise<void> {
  await env.DB.prepare(`DELETE FROM publications WHERE id = ?1`).bind(pub.id).run();
  await deleteMediaMany([pub.pdf_key, pub.cover_key]);
}

export type FileOutcome = { ok: true; body: Record<string, unknown> } | { ok: false; status: number; error: string };

/** Store a new PDF streamed in the request body and replace the old one. The page count comes from the browser. */
export async function replacePdf(pub: AdminPublicationRow, request: Request, email: string): Promise<FileOutcome> {
  const pages = Number.parseInt(request.headers.get('x-page-count') ?? '', 10);
  if (!Number.isSafeInteger(pages) || pages < 1 || pages > MAX_PAGES) {
    return { ok: false, status: 400, error: 'The number of pages could not be read from this PDF.' };
  }
  const stored = await storePdf(request);
  if (!stored.ok) return stored;

  await env.DB.prepare(
    `UPDATE publications SET pdf_key = ?2, pdf_bytes = ?3, page_count = ?4, updated_at = datetime('now'), updated_by = ?5 WHERE id = ?1`,
  )
    .bind(pub.id, stored.key, stored.bytes, pages, email)
    .run();
  if (pub.pdf_key) await deleteMedia(pub.pdf_key);
  return { ok: true, body: { pdf: mediaUrl(stored.key), pages, bytes: stored.bytes } };
}

/** Store a cover image (made from page 1 in the browser, or uploaded by the admin) and replace the old one. */
export async function replaceCover(pub: AdminPublicationRow, form: FormData, email: string): Promise<FileOutcome> {
  const file = form.get('cover');
  if (!(file instanceof File) || file.size === 0) return { ok: false, status: 400, error: 'No image was received.' };
  const custom = form.get('custom') === '1' ? 1 : 0;
  const stored = await storeImage(file, 'publications');
  if (!stored.ok) return { ok: false, status: 415, error: stored.error };

  const width = readDimension(form.get('width'));
  const height = readDimension(form.get('height'));
  await env.DB.prepare(
    `UPDATE publications SET cover_key = ?2, cover_width = ?3, cover_height = ?4, cover_custom = ?5,
            updated_at = datetime('now'), updated_by = ?6 WHERE id = ?1`,
  )
    .bind(pub.id, stored.key, width, height, custom, email)
    .run();
  if (pub.cover_key) await deleteMedia(pub.cover_key);
  return { ok: true, body: { cover: mediaUrl(stored.key) } };
}
