import { env } from 'cloudflare:workers';
import { sanitizeHtml, isEmptyHtml } from './sanitize';
import { DEMAND_SLUG, type DemandRow } from './demands';
import { slugify } from './form-utils';

export type AdminDemandRow = DemandRow & { published: number; created_at: string; updated_by: string };

export type DemandInput = {
  slug: string;
  sort_order: number;
  title_en: string;
  title_hi: string;
  summary_en: string;
  summary_hi: string;
  body_en: string;
  body_hi: string;
  published: number;
};

export type DemandFieldErrors = Partial<Record<keyof DemandInput, string>>;

const LIMITS = { title: 160, summary: 400, body: 200_000, slug: 80, order: 999 };

export type AdminDemandListRow = Pick<
  AdminDemandRow,
  'id' | 'slug' | 'sort_order' | 'title_en' | 'title_hi' | 'published' | 'updated_at' | 'updated_by'
> & { has_hindi: number };

export async function listAllDemands(): Promise<AdminDemandListRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT id, slug, sort_order, title_en, title_hi, published, updated_at, updated_by,
            (TRIM(title_hi) != '' AND (TRIM(body_hi) != '' OR TRIM(body_en) = '')) AS has_hindi
       FROM demands ORDER BY sort_order, id`,
  ).all<AdminDemandListRow>();
  return results;
}

export async function countDemands(): Promise<{ total: number; drafts: number }> {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS total, COALESCE(SUM(published = 0), 0) AS drafts FROM demands`,
  ).first<{ total: number; drafts: number }>();
  return row ?? { total: 0, drafts: 0 };
}

/** The number a new demand gets by default: one after the last. */
export async function nextDemandOrder(): Promise<number> {
  const row = await env.DB.prepare(`SELECT COALESCE(MAX(sort_order), 0) + 1 AS n FROM demands`).first<{ n: number }>();
  return Math.min(row?.n ?? 1, LIMITS.order);
}

export async function getDemandForEdit(slug: string): Promise<AdminDemandRow | null> {
  if (!DEMAND_SLUG.test(slug)) return null;
  return env.DB.prepare(`SELECT * FROM demands WHERE slug = ?1`).bind(slug).first<AdminDemandRow>();
}

/** Read, trim, sanitise and validate the demand form. */
export async function parseDemandForm(
  form: FormData,
  mode: 'create' | 'edit',
  existing?: AdminDemandRow,
): Promise<{ input: DemandInput; errors: DemandFieldErrors }> {
  const text = (name: string) => String(form.get(name) ?? '').trim();
  const errors: DemandFieldErrors = {};
  // Bodies come from the editor's script; if it never loaded, keep what was stored.
  const body = (name: 'body_en' | 'body_hi') =>
    form.has(name) ? sanitizeHtml(String(form.get(name))) : (existing?.[name] ?? '');
  const orderText = text('sort_order');

  const input: DemandInput = {
    slug: mode === 'create' ? text('slug').toLowerCase() : existing!.slug,
    sort_order: /^\d{1,3}$/.test(orderText) ? Number(orderText) : 0,
    title_en: text('title_en'),
    title_hi: text('title_hi'),
    summary_en: text('summary_en'),
    summary_hi: text('summary_hi'),
    body_en: await body('body_en'),
    body_hi: await body('body_hi'),
    published: form.get('published') === 'on' ? 1 : 0,
  };
  if (isEmptyHtml(input.body_en)) input.body_en = '';
  if (isEmptyHtml(input.body_hi)) input.body_hi = '';

  if (mode === 'create') {
    if (!input.slug) input.slug = slugify(input.title_en);
    if (!input.slug) errors.slug = 'Enter a web address in English letters, for example "old-pension".';
    else if (input.slug.length > LIMITS.slug || !DEMAND_SLUG.test(input.slug)) {
      errors.slug = 'Use only lowercase English letters, numbers and single hyphens, for example "old-pension".';
    } else if (await getDemandForEdit(input.slug)) {
      errors.slug = `Another demand already uses /demands/${input.slug}. Choose a different address.`;
    }
  }

  if (!/^\d{1,3}$/.test(orderText) || input.sort_order < 1) {
    errors.sort_order = `Enter a whole number from 1 to ${LIMITS.order}.`;
  }
  if (!input.title_en) errors.title_en = 'Enter the demand in English.';
  else if (input.title_en.length > LIMITS.title) errors.title_en = `Keep the demand under ${LIMITS.title} characters.`;
  if (input.title_hi.length > LIMITS.title) errors.title_hi = `Keep the demand under ${LIMITS.title} characters.`;
  if (input.summary_en.length > LIMITS.summary) errors.summary_en = `Keep the summary under ${LIMITS.summary} characters.`;
  if (input.summary_hi.length > LIMITS.summary) errors.summary_hi = `Keep the summary under ${LIMITS.summary} characters.`;
  if (input.body_en.length > LIMITS.body) errors.body_en = 'The English text is too long to save.';
  if (input.body_hi.length > LIMITS.body) errors.body_hi = 'The Hindi text is too long to save.';
  if (!input.body_en && !input.summary_en && input.published) {
    errors.body_en = 'Write the page (or at least a summary) before publishing it.';
  }

  return { input, errors };
}

export async function createDemand(input: DemandInput, email: string): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO demands (slug, sort_order, title_en, title_hi, summary_en, summary_hi, body_en, body_hi, published, updated_by)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`,
  )
    .bind(input.slug, input.sort_order, input.title_en, input.title_hi, input.summary_en, input.summary_hi,
      input.body_en, input.body_hi, input.published, email)
    .run();
}

export async function updateDemand(existing: AdminDemandRow, input: DemandInput, email: string): Promise<void> {
  await env.DB.prepare(
    `UPDATE demands SET sort_order = ?2, title_en = ?3, title_hi = ?4, summary_en = ?5, summary_hi = ?6,
            body_en = ?7, body_hi = ?8, published = ?9, updated_at = datetime('now'), updated_by = ?10
      WHERE id = ?1`,
  )
    .bind(existing.id, input.sort_order, input.title_en, input.title_hi, input.summary_en, input.summary_hi,
      input.body_en, input.body_hi, input.published, email)
    .run();
}

export async function deleteDemand(existing: AdminDemandRow): Promise<void> {
  await env.DB.prepare(`DELETE FROM demands WHERE id = ?1`).bind(existing.id).run();
}
