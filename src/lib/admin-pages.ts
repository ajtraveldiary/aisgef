import { env } from 'cloudflare:workers';
import { sanitizeHtml, isEmptyHtml } from './sanitize';
import type { PageRow } from './pages';

export type AdminPageRow = PageRow & { published: number; updated_by: string };

export type PageInput = {
  slug: string;
  title_en: string;
  title_hi: string;
  intro_en: string;
  intro_hi: string;
  body_en: string;
  body_hi: string;
  menu_order: number;
  published: number;
};

export type FieldErrors = Partial<Record<keyof PageInput, string>>;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Paths the site already uses; a page with one of these slugs would be unreachable or clash.
const RESERVED = new Set([
  'admin', 'api', 'hi', 'en', 'news', 'gallery', 'videos', 'publications',
  'affiliates', 'magazines', 'national-executive', 'contact',
  'media', 'brand', '_astro', 'cdn-cgi', '404', 'favicon-32', 'apple-touch-icon', 'sitemap', 'robots',
]);

const LIMITS = { title: 160, intro: 400, body: 200_000 };

export async function listAllPages(): Promise<AdminPageRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT * FROM pages ORDER BY menu_order, title_en`,
  ).all<AdminPageRow>();
  return results;
}

export async function getPageForEdit(slug: string): Promise<AdminPageRow | null> {
  if (!SLUG.test(slug)) return null;
  return env.DB.prepare(`SELECT * FROM pages WHERE slug = ?1`).bind(slug).first<AdminPageRow>();
}

/** Read, trim, sanitise and validate the editor form. */
export async function parsePageForm(
  form: FormData,
  mode: 'create' | 'edit',
  existing?: Pick<PageRow, 'body_en' | 'body_hi'>,
): Promise<{ input: PageInput; errors: FieldErrors }> {
  const text = (name: string) => String(form.get(name) ?? '').trim();
  const errors: FieldErrors = {};
  // The body fields come from the editor's script. If it never loaded, the field is absent:
  // keep the stored text rather than wiping it.
  const body = async (name: 'body_en' | 'body_hi') =>
    form.has(name) ? sanitizeHtml(String(form.get(name))) : (existing?.[name] ?? '');

  const input: PageInput = {
    slug: text('slug').toLowerCase(),
    title_en: text('title_en'),
    title_hi: text('title_hi'),
    intro_en: text('intro_en'),
    intro_hi: text('intro_hi'),
    body_en: await body('body_en'),
    body_hi: await body('body_hi'),
    menu_order: Number.parseInt(text('menu_order') || '0', 10),
    published: form.get('published') === 'on' ? 1 : 0,
  };

  if (isEmptyHtml(input.body_en)) input.body_en = '';
  if (isEmptyHtml(input.body_hi)) input.body_hi = '';

  if (mode === 'create') {
    if (!input.slug) errors.slug = 'Enter a web address for the page, for example "office-bearers".';
    else if (!SLUG.test(input.slug)) errors.slug = 'Use only lowercase English letters, numbers and single hyphens, for example "office-bearers".';
    else if (RESERVED.has(input.slug)) errors.slug = `"${input.slug}" is already used by another part of the site. Choose a different address.`;
    else if (await getPageForEdit(input.slug)) errors.slug = `A page at /${input.slug} already exists. Choose a different address.`;
  }

  if (!input.title_en) errors.title_en = 'Enter the English title.';
  else if (input.title_en.length > LIMITS.title) errors.title_en = `Keep the title under ${LIMITS.title} characters.`;
  if (input.title_hi.length > LIMITS.title) errors.title_hi = `Keep the title under ${LIMITS.title} characters.`;
  if (input.intro_en.length > LIMITS.intro) errors.intro_en = `Keep the introduction under ${LIMITS.intro} characters.`;
  if (input.intro_hi.length > LIMITS.intro) errors.intro_hi = `Keep the introduction under ${LIMITS.intro} characters.`;
  if (input.body_en.length > LIMITS.body) errors.body_en = 'The English text is too long to save.';
  if (input.body_hi.length > LIMITS.body) errors.body_hi = 'The Hindi text is too long to save.';
  if (!Number.isFinite(input.menu_order) || input.menu_order < 0 || input.menu_order > 999) {
    errors.menu_order = 'Enter a number from 0 to 999.';
    input.menu_order = 0;
  }

  return { input, errors };
}

export async function updatePage(slug: string, input: PageInput, email: string): Promise<boolean> {
  const result = await env.DB.prepare(
    `UPDATE pages SET title_en = ?2, title_hi = ?3, intro_en = ?4, intro_hi = ?5, body_en = ?6, body_hi = ?7,
            menu_order = ?8, published = ?9, updated_at = datetime('now'), updated_by = ?10
      WHERE slug = ?1`,
  )
    .bind(slug, input.title_en, input.title_hi, input.intro_en, input.intro_hi, input.body_en, input.body_hi, input.menu_order, input.published, email)
    .run();
  return result.meta.changes === 1;
}

export async function createPage(input: PageInput, email: string): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO pages (slug, title_en, title_hi, intro_en, intro_hi, body_en, body_hi, menu_order, published, updated_by)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`,
  )
    .bind(input.slug, input.title_en, input.title_hi, input.intro_en, input.intro_hi, input.body_en, input.body_hi, input.menu_order, input.published, email)
    .run();
}
