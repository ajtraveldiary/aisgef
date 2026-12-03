import { env } from 'cloudflare:workers';
import { ORG_COLUMNS, type OrgRow } from './organisations';
import { storeImage, deleteMedia, deleteMediaMany } from './media';
import { SLUG, SLUG_MAX, slugify, readDimension } from './form-utils';
import { getState } from '../data/states';

export type AdminOrgRow = OrgRow & { published: number; updated_by: string };

export type OrgInput = {
  slug: string;
  state: string;
  short_name: string;
  name_en: string;
  name_hi: string;
  about_en: string;
  about_hi: string;
  founded: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  facebook: string;
  instagram: string;
  x: string;
  youtube: string;
  published: number;
};

export type OrgFieldErrors = Partial<Record<keyof OrgInput | 'logo', string>>;

export type LogoChange =
  | { kind: 'keep' }
  | { kind: 'remove' }
  | { kind: 'replace'; file: File; width: number | null; height: number | null };

export const LINK_FIELDS = [
  { key: 'website', label: 'Website', example: 'https://www.example.org' },
  { key: 'facebook', label: 'Facebook page', example: 'https://www.facebook.com/…' },
  { key: 'instagram', label: 'Instagram', example: 'https://www.instagram.com/…' },
  { key: 'x', label: 'X (Twitter)', example: 'https://x.com/…' },
  { key: 'youtube', label: 'YouTube channel', example: 'https://www.youtube.com/@…' },
] as const;

const LIMITS = { short: 30, name: 200, about: 5000, address: 500, phone: 60, email: 120, url: 300 };
const ADMIN_COLUMNS = `${ORG_COLUMNS}, published, updated_by`;

export type AdminOrgListRow = Pick<AdminOrgRow, 'id' | 'slug' | 'state' | 'short_name' | 'name_en' | 'name_hi' | 'logo_key' | 'published'> & {
  people: number;
  publications: number;
  news: number;
};

export async function listAllOrgs(): Promise<AdminOrgListRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT o.id, o.slug, o.state, o.short_name, o.name_en, o.name_hi, o.logo_key, o.published,
            (SELECT COUNT(*) FROM office_bearers b WHERE b.org_id = o.id) AS people,
            (SELECT COUNT(*) FROM publications p WHERE p.org_id = o.id) AS publications,
            (SELECT COUNT(*) FROM news n WHERE n.org_id = o.id) AS news
       FROM organisations o ORDER BY o.short_name COLLATE NOCASE, o.id LIMIT 1000`,
  ).all<AdminOrgListRow>();
  return results;
}

export async function countOrgs(): Promise<{ total: number; drafts: number; states: number }> {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS total, COALESCE(SUM(published = 0), 0) AS drafts, COUNT(DISTINCT state) AS states FROM organisations`,
  ).first<{ total: number; drafts: number; states: number }>();
  return row ?? { total: 0, drafts: 0, states: 0 };
}

export async function getOrgForEdit(id: string | undefined): Promise<AdminOrgRow | null> {
  const n = Number(id);
  if (!Number.isSafeInteger(n) || n < 1) return null;
  return env.DB.prepare(`SELECT ${ADMIN_COLUMNS} FROM organisations WHERE id = ?1`).bind(n).first<AdminOrgRow>();
}

export type OrgOption = { id: number; state: string; short_name: string; name_en: string; published: number };

/** Every organisation, drafts included, for the "Organisation" field on publications and news. */
export async function listOrgOptions(): Promise<OrgOption[]> {
  const { results } = await env.DB.prepare(
    `SELECT id, state, short_name, name_en, published FROM organisations ORDER BY short_name COLLATE NOCASE, id`,
  ).all<OrgOption>();
  return results;
}

/** Read an "Organisation" select: the id of an existing organisation, or null for none. */
export async function readOrgField(form: FormData): Promise<{ orgId: number | null; state: string | null }> {
  const n = Number(form.get('org_id') ?? '');
  if (!Number.isSafeInteger(n) || n < 1) return { orgId: null, state: null };
  const row = await env.DB.prepare(`SELECT id, state FROM organisations WHERE id = ?1`).bind(n).first<{ id: number; state: string }>();
  return row ? { orgId: row.id, state: row.state } : { orgId: null, state: null };
}

/** Accept "www.fseto.org" as well as full addresses; only http(s) links are kept. */
export function normaliseUrl(value: string): { url: string; ok: boolean } {
  if (!value) return { url: '', ok: true };
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  try {
    const u = new URL(withScheme);
    if ((u.protocol !== 'https:' && u.protocol !== 'http:') || !u.hostname.includes('.')) return { url: value, ok: false };
    return { url: u.href, ok: true };
  } catch {
    return { url: value, ok: false };
  }
}

/** Read, trim and validate the organisation form. The logo is checked but not stored here. */
export async function parseOrgForm(
  form: FormData,
  mode: 'create' | 'edit',
  existing?: AdminOrgRow,
): Promise<{ input: OrgInput; errors: OrgFieldErrors; logo: LogoChange }> {
  const line = (name: string) => String(form.get(name) ?? '').trim().replace(/\s+/g, ' ');
  const block = (name: string) => String(form.get(name) ?? '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const errors: OrgFieldErrors = {};

  const input: OrgInput = {
    slug: mode === 'create' ? line('slug').toLowerCase() : existing!.slug,
    state: line('state'),
    short_name: line('short_name'),
    name_en: line('name_en'),
    name_hi: line('name_hi'),
    about_en: block('about_en'),
    about_hi: block('about_hi'),
    founded: line('founded'),
    address: block('address'),
    phone: line('phone'),
    email: line('email').toLowerCase(),
    website: '',
    facebook: '',
    instagram: '',
    x: '',
    youtube: '',
    published: form.get('published') === 'on' ? 1 : 0,
  };
  for (const { key, label } of LINK_FIELDS) {
    const { url, ok } = normaliseUrl(line(key));
    input[key] = url;
    if (!ok) errors[key] = `Enter the full web address of the ${label.toLowerCase()}, starting with https://`;
    else if (url.length > LIMITS.url) errors[key] = 'This address is too long.';
  }

  const file = form.get('logo');
  let logo: LogoChange = { kind: 'keep' };
  if (file instanceof File && file.size > 0) {
    logo = { kind: 'replace', file, width: readDimension(form.get('logo_width')), height: readDimension(form.get('logo_height')) };
  } else if (form.get('remove_logo') === 'on' && existing?.logo_key) {
    logo = { kind: 'remove' };
  }

  if (mode === 'create') {
    if (!input.slug) input.slug = slugify(input.short_name);
    // An empty short name has its own message; only ask for the address when the short name gave none.
    if (!input.slug) {
      if (input.short_name) errors.slug = 'Enter a web address in English letters, for example "fseto".';
    }
    else if (input.slug.length > SLUG_MAX || !SLUG.test(input.slug)) {
      errors.slug = 'Use only lowercase English letters, numbers and single hyphens, for example "fseto".';
    } else if (await env.DB.prepare(`SELECT 1 FROM organisations WHERE slug = ?1`).bind(input.slug).first()) {
      errors.slug = `Another organisation already uses the address "${input.slug}". Add a few letters, for example the state.`;
    }
  }

  const state = getState(input.state);
  if (!state || state.kind === 'national') errors.state = 'Choose the state or union territory.';
  if (!input.short_name) errors.short_name = 'Enter the short name, for example "FSETO".';
  else if (input.short_name.length > LIMITS.short) errors.short_name = `Keep the short name under ${LIMITS.short} characters.`;
  if (!input.name_en) errors.name_en = 'Enter the full name in English.';
  else if (input.name_en.length > LIMITS.name) errors.name_en = `Keep the name under ${LIMITS.name} characters.`;
  if (input.name_hi.length > LIMITS.name) errors.name_hi = `Keep the name under ${LIMITS.name} characters.`;
  if (input.about_en.length > LIMITS.about) errors.about_en = `Keep this under ${LIMITS.about} characters.`;
  if (input.about_hi.length > LIMITS.about) errors.about_hi = `Keep this under ${LIMITS.about} characters.`;
  const year = Number(input.founded);
  if (input.founded && (!/^\d{4}$/.test(input.founded) || year < 1850 || year > new Date().getFullYear())) {
    errors.founded = 'Enter the year as four digits, for example 1975, or leave it empty.';
  }
  if (input.address.length > LIMITS.address) errors.address = `Keep the address under ${LIMITS.address} characters.`;
  if (input.phone.length > LIMITS.phone || (input.phone && !/^[0-9+()\-\/,. ]+$/.test(input.phone))) {
    errors.phone = 'Use digits, spaces and + ( ) - / only. Separate several numbers with commas.';
  }
  if (input.email && (input.email.length > LIMITS.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email))) {
    errors.email = 'Enter an email address like office@example.org, or leave it empty.';
  }

  // List the problems in the order the fields appear on the form.
  const order: (keyof OrgFieldErrors)[] = [
    'short_name', 'state', 'name_en', 'name_hi', 'founded', 'about_en', 'about_hi', 'address', 'phone', 'email',
    'website', 'facebook', 'instagram', 'x', 'youtube', 'slug',
  ];
  const ordered: OrgFieldErrors = {};
  for (const key of order) if (errors[key]) ordered[key] = errors[key];
  return { input, errors: ordered, logo };
}

export async function applyLogoUpload(
  logo: LogoChange,
): Promise<{ ok: true; key: string | null } | { ok: false; error: string }> {
  if (logo.kind !== 'replace') return { ok: true, key: null };
  const stored = await storeImage(logo.file, 'orgs');
  return stored.ok ? { ok: true, key: stored.key } : stored;
}

const FIELD_ORDER = [
  'state', 'short_name', 'name_en', 'name_hi', 'about_en', 'about_hi', 'founded', 'address', 'phone', 'email',
  'website', 'facebook', 'instagram', 'x', 'youtube', 'published',
] as const;

/** Create an organisation and return its id. */
export async function createOrg(
  input: OrgInput,
  logoKey: string | null,
  size: { width: number | null; height: number | null },
  email: string,
): Promise<number> {
  const values = FIELD_ORDER.map((f) => input[f]);
  const row = await env.DB.prepare(
    `INSERT INTO organisations (slug, ${FIELD_ORDER.join(', ')}, logo_key, logo_width, logo_height, updated_by)
     VALUES (${Array.from({ length: FIELD_ORDER.length + 5 }, (_, i) => `?${i + 1}`).join(', ')}) RETURNING id`,
  )
    .bind(input.slug, ...values, logoKey ?? '', logoKey ? size.width : null, logoKey ? size.height : null, email)
    .first<{ id: number }>();
  return row!.id;
}

export async function updateOrg(
  existing: AdminOrgRow,
  input: OrgInput,
  logo: LogoChange,
  newKey: string | null,
  email: string,
): Promise<void> {
  let key = existing.logo_key;
  let width = existing.logo_width;
  let height = existing.logo_height;
  if (logo.kind === 'remove') [key, width, height] = ['', null, null];
  if (logo.kind === 'replace' && newKey) [key, width, height] = [newKey, logo.width, logo.height];

  const sets = FIELD_ORDER.map((f, i) => `${f} = ?${i + 2}`).join(', ');
  const n = FIELD_ORDER.length + 2;
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE organisations SET ${sets}, logo_key = ?${n}, logo_width = ?${n + 1}, logo_height = ?${n + 2},
              updated_at = datetime('now'), updated_by = ?${n + 3}
        WHERE id = ?1`,
    ).bind(existing.id, ...FIELD_ORDER.map((f) => input[f]), key, width, height, email),
    // Publications follow their organisation if it moves to another state.
    env.DB.prepare(`UPDATE publications SET state = ?2 WHERE org_id = ?1`).bind(existing.id, input.state),
  ]);

  if (existing.logo_key && existing.logo_key !== key) await deleteMedia(existing.logo_key);
}

/**
 * Delete an organisation with its logo and office bearers. Its publications and news stay on the
 * website as the federation's (publications keep their state).
 */
export async function deleteOrg(existing: AdminOrgRow): Promise<void> {
  const { results: photos } = await env.DB.prepare(
    `SELECT photo_key FROM office_bearers WHERE org_id = ?1 AND photo_key != ''`,
  )
    .bind(existing.id)
    .all<{ photo_key: string }>();
  await env.DB.batch([
    env.DB.prepare(`UPDATE publications SET org_id = NULL WHERE org_id = ?1`).bind(existing.id),
    env.DB.prepare(`UPDATE news SET org_id = NULL WHERE org_id = ?1`).bind(existing.id),
    env.DB.prepare(`DELETE FROM office_bearers WHERE org_id = ?1`).bind(existing.id),
    env.DB.prepare(`DELETE FROM organisations WHERE id = ?1`).bind(existing.id),
  ]);
  await deleteMediaMany([existing.logo_key, ...photos.map((p) => p.photo_key)]);
}

/** The office-bearer screens of one organisation. */
export function orgPeopleGroup(org: { id: number; short_name: string }) {
  return { orgId: org.id, base: `/admin/affiliates/${org.id}/office-bearers`, title: `${org.short_name} office bearers` };
}
