import { env } from 'cloudflare:workers';
import { MAGAZINE_COLUMNS, type MagazineRow } from './magazines';
import { PUBLICATION_COLUMNS, type DocLang } from './publications';
import { DOC_LANGS, type AdminPublicationRow } from './admin-publications';
import { readOrgField } from './admin-organisations';
import { deleteMediaMany } from './media';
import { SLUG, SLUG_MAX, slugify } from './form-utils';
import { isStateCode, NATIONAL } from '../data/states';

export type AdminMagazineRow = MagazineRow & { published: number; updated_by: string };

export type MagazineInput = {
  slug: string;
  title_en: string;
  title_hi: string;
  description_en: string;
  description_hi: string;
  doc_lang: DocLang;
  state: string;
  org_id: number | null;
  allow_download: number;
  published: number;
};

export type MagazineFieldErrors = Partial<Record<keyof MagazineInput, string>>;

const LIMITS = { title: 200, description: 1500 };
const ADMIN_COLUMNS = `${MAGAZINE_COLUMNS}, published, updated_by`;

export type AdminMagazineListRow = Pick<AdminMagazineRow, 'id' | 'slug' | 'title_en' | 'title_hi' | 'state' | 'org_short' | 'published'> & {
  issues: number;
  drafts: number;
  missing: number;
  latest_month: string | null;
  latest_cover: string | null;
};

export async function listAllMagazines(): Promise<AdminMagazineListRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT m.id, m.slug, m.title_en, m.title_hi, m.state, m.published,
            (SELECT o.short_name FROM organisations o WHERE o.id = m.org_id) AS org_short,
            (SELECT COUNT(*) FROM publications p WHERE p.magazine_id = m.id) AS issues,
            (SELECT COUNT(*) FROM publications p WHERE p.magazine_id = m.id AND p.published = 0) AS drafts,
            (SELECT COUNT(*) FROM publications p WHERE p.magazine_id = m.id AND p.pdf_key = '') AS missing,
            (SELECT MAX(p.issue_month) FROM publications p WHERE p.magazine_id = m.id) AS latest_month,
            (SELECT p.cover_key FROM publications p WHERE p.magazine_id = m.id AND p.cover_key != ''
               ORDER BY p.issue_month DESC, p.id DESC LIMIT 1) AS latest_cover
       FROM magazines m ORDER BY m.title_en COLLATE NOCASE LIMIT 200`,
  ).all<AdminMagazineListRow>();
  return results;
}

export async function getMagazineForEdit(id: string | undefined): Promise<AdminMagazineRow | null> {
  const n = Number(id);
  if (!Number.isSafeInteger(n) || n < 1) return null;
  return env.DB.prepare(`SELECT ${ADMIN_COLUMNS} FROM magazines WHERE id = ?1`).bind(n).first<AdminMagazineRow>();
}

/** All issues of a magazine for the admin, drafts and ones without a PDF included, newest first. */
export async function listIssuesForAdmin(magazineId: number): Promise<AdminPublicationRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${PUBLICATION_COLUMNS}, published, updated_by FROM publications WHERE magazine_id = ?1
      ORDER BY issue_month DESC, id DESC LIMIT 1000`,
  )
    .bind(magazineId)
    .all<AdminPublicationRow>();
  return results;
}

export async function parseMagazineForm(
  form: FormData,
  mode: 'create' | 'edit',
  existing?: AdminMagazineRow,
): Promise<{ input: MagazineInput; errors: MagazineFieldErrors }> {
  const text = (name: string) => String(form.get(name) ?? '').trim();
  const errors: MagazineFieldErrors = {};
  const docLang = text('doc_lang');
  const state = text('state');
  const org = await readOrgField(form);
  const input: MagazineInput = {
    slug: mode === 'create' ? text('slug').toLowerCase() : existing!.slug,
    title_en: text('title_en').replace(/\s+/g, ' '),
    title_hi: text('title_hi').replace(/\s+/g, ' '),
    description_en: text('description_en'),
    description_hi: text('description_hi'),
    doc_lang: DOC_LANGS.some((l) => l.value === docLang) ? (docLang as DocLang) : 'en',
    state: org.state ?? (isStateCode(state) ? state : NATIONAL),
    org_id: org.orgId,
    allow_download: form.get('allow_download') === 'on' ? 1 : 0,
    published: form.get('published') === 'on' ? 1 : 0,
  };

  if (!input.title_en) errors.title_en = 'Enter the name of the magazine in English.';
  else if (input.title_en.length > LIMITS.title) errors.title_en = `Keep the name under ${LIMITS.title} characters.`;
  if (input.title_hi.length > LIMITS.title) errors.title_hi = `Keep the name under ${LIMITS.title} characters.`;
  if (input.description_en.length > LIMITS.description) errors.description_en = `Keep the description under ${LIMITS.description} characters.`;
  if (input.description_hi.length > LIMITS.description) errors.description_hi = `Keep the description under ${LIMITS.description} characters.`;

  if (mode === 'create') {
    if (!input.slug) input.slug = slugify(input.title_en);
    if (!input.slug) {
      if (input.title_en) errors.slug = 'Enter a web address in English letters, for example "sangharsh-patrika".';
    } else if (input.slug.length > SLUG_MAX || !SLUG.test(input.slug)) {
      errors.slug = 'Use only lowercase English letters, numbers and single hyphens, for example "sangharsh-patrika".';
    } else if (await env.DB.prepare(`SELECT 1 FROM magazines WHERE slug = ?1`).bind(input.slug).first()) {
      errors.slug = `Another magazine already uses /magazines/${input.slug}.`;
    }
  }
  return { input, errors };
}

const MAG_FIELDS = ['title_en', 'title_hi', 'description_en', 'description_hi', 'doc_lang', 'state', 'org_id', 'allow_download', 'published'] as const;

export async function createMagazine(input: MagazineInput, email: string): Promise<number> {
  const row = await env.DB.prepare(
    `INSERT INTO magazines (slug, ${MAG_FIELDS.join(', ')}, updated_by)
     VALUES (${Array.from({ length: MAG_FIELDS.length + 2 }, (_, i) => `?${i + 1}`).join(', ')}) RETURNING id`,
  )
    .bind(input.slug, ...MAG_FIELDS.map((f) => input[f]), email)
    .first<{ id: number }>();
  return row!.id;
}

/** Save the magazine; its issues follow its state and organisation. */
export async function updateMagazine(mag: AdminMagazineRow, input: MagazineInput, email: string): Promise<void> {
  const sets = MAG_FIELDS.map((f, i) => `${f} = ?${i + 2}`).join(', ');
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE magazines SET ${sets}, updated_at = datetime('now'), updated_by = ?${MAG_FIELDS.length + 2} WHERE id = ?1`,
    ).bind(mag.id, ...MAG_FIELDS.map((f) => input[f]), email),
    env.DB.prepare(`UPDATE publications SET state = ?2, org_id = ?3 WHERE magazine_id = ?1`).bind(mag.id, input.state, input.org_id),
  ]);
}

/** Delete a magazine with every issue, PDF and cover. */
export async function deleteMagazine(mag: AdminMagazineRow): Promise<void> {
  const { results } = await env.DB.prepare(`SELECT pdf_key, cover_key FROM publications WHERE magazine_id = ?1`)
    .bind(mag.id)
    .all<{ pdf_key: string; cover_key: string }>();
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM publications WHERE magazine_id = ?1`).bind(mag.id),
    env.DB.prepare(`DELETE FROM magazines WHERE id = ?1`).bind(mag.id),
  ]);
  await deleteMediaMany(results.flatMap((r) => [r.pdf_key, r.cover_key]));
}

// ---------- Issues ----------

export type IssueInput = {
  /** YYYY-MM */
  issue_month: string;
  /** Optional title of this issue, e.g. "Conference special". */
  title_en: string;
  title_hi: string;
  description_en: string;
  description_hi: string;
  doc_lang: DocLang;
  allow_download: number;
  published: number;
};

export type IssueFieldErrors = Partial<Record<keyof IssueInput, string>>;

export function parseIssueForm(form: FormData): { input: IssueInput; errors: IssueFieldErrors } {
  const text = (name: string) => String(form.get(name) ?? '').trim();
  const errors: IssueFieldErrors = {};
  const month = text('issue_m');
  const year = text('issue_y');
  const docLang = text('doc_lang');
  const input: IssueInput = {
    issue_month: /^\d{4}$/.test(year) && /^(0[1-9]|1[0-2])$/.test(month) ? `${year}-${month}` : '',
    title_en: text('title_en').replace(/\s+/g, ' '),
    title_hi: text('title_hi').replace(/\s+/g, ' '),
    description_en: text('description_en'),
    description_hi: text('description_hi'),
    doc_lang: DOC_LANGS.some((l) => l.value === docLang) ? (docLang as DocLang) : 'en',
    allow_download: form.get('allow_download') === 'on' ? 1 : 0,
    published: form.get('published') === 'on' ? 1 : 0,
  };
  const y = Number(year);
  if (!input.issue_month || y < 1950 || y > new Date().getFullYear() + 1) {
    errors.issue_month = 'Choose the month and enter the year as four digits, for example 2026.';
  }
  if (input.title_en.length > LIMITS.title) errors.title_en = `Keep the title under ${LIMITS.title} characters.`;
  if (input.title_hi.length > LIMITS.title) errors.title_hi = `Keep the title under ${LIMITS.title} characters.`;
  if (input.description_en.length > LIMITS.description) errors.description_en = `Keep the description under ${LIMITS.description} characters.`;
  if (input.description_hi.length > LIMITS.description) errors.description_hi = `Keep the description under ${LIMITS.description} characters.`;
  return { input, errors };
}

/** The address of an issue within its magazine: "2026-12", or "2026-12-2" when that month already has one. */
async function freeIssueKey(magazineId: number, month: string, exceptId = 0): Promise<string> {
  const { results } = await env.DB.prepare(
    `SELECT issue_key FROM publications WHERE magazine_id = ?1 AND issue_month = ?2 AND id != ?3`,
  )
    .bind(magazineId, month, exceptId)
    .all<{ issue_key: string }>();
  const taken = new Set(results.map((r) => r.issue_key));
  for (const key of [month, ...Array.from({ length: 8 }, (_, i) => `${month}-${i + 2}`)]) {
    if (!taken.has(key)) return key;
  }
  throw new Error('Too many issues in one month.');
}

/** Publication slugs are unique across the site, so an issue gets "<magazine>-<key>" plus a suffix if needed. */
async function freeSlug(base: string): Promise<string> {
  for (let n = 1; n < 50; n++) {
    const slug = (n === 1 ? base : `${base}-${n}`).slice(0, SLUG_MAX).replace(/-+$/, '');
    if (!(await env.DB.prepare(`SELECT 1 FROM publications WHERE slug = ?1`).bind(slug).first())) return slug;
  }
  throw new Error('No free address for this issue.');
}

/** Create an issue (without its PDF yet). `second` is true when its month already had an issue. */
export async function createIssue(mag: AdminMagazineRow, input: IssueInput, email: string): Promise<{ id: number; second: boolean }> {
  const key = await freeIssueKey(mag.id, input.issue_month);
  const slug = await freeSlug(`${mag.slug}-${key}`);
  const row = await env.DB.prepare(
    `INSERT INTO publications (slug, pub_date, title_en, title_hi, description_en, description_hi, doc_lang, state, org_id,
                               allow_download, published, updated_by, magazine_id, issue_month, issue_key)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15) RETURNING id`,
  )
    .bind(slug, `${input.issue_month}-01`, input.title_en, input.title_hi, input.description_en, input.description_hi,
      input.doc_lang, mag.state, mag.org_id, input.allow_download, input.published, email, mag.id, input.issue_month, key)
    .first<{ id: number }>();
  return { id: row!.id, second: key !== input.issue_month };
}

export async function updateIssue(pub: AdminPublicationRow, mag: AdminMagazineRow, input: IssueInput, email: string): Promise<void> {
  const key = input.issue_month === pub.issue_month ? pub.issue_key : await freeIssueKey(mag.id, input.issue_month, pub.id);
  await env.DB.prepare(
    `UPDATE publications SET pub_date = ?2, title_en = ?3, title_hi = ?4, description_en = ?5, description_hi = ?6,
            doc_lang = ?7, allow_download = ?8, published = ?9, issue_month = ?10, issue_key = ?11,
            state = ?12, org_id = ?13, updated_at = datetime('now'), updated_by = ?14
      WHERE id = ?1`,
  )
    .bind(pub.id, `${input.issue_month}-01`, input.title_en, input.title_hi, input.description_en, input.description_hi,
      input.doc_lang, input.allow_download, input.published, input.issue_month, key, mag.state, mag.org_id, email)
    .run();
}

export async function getIssueForEdit(magazineId: number, id: string | undefined): Promise<AdminPublicationRow | null> {
  const n = Number(id);
  if (!Number.isSafeInteger(n) || n < 1) return null;
  return env.DB.prepare(`SELECT ${PUBLICATION_COLUMNS}, published, updated_by FROM publications WHERE id = ?1 AND magazine_id = ?2`)
    .bind(n, magazineId)
    .first<AdminPublicationRow>();
}
