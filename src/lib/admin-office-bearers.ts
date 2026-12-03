import { env } from 'cloudflare:workers';
import { OFFICE_BEARER_COLUMNS, type OfficeBearerRow } from './office-bearers';
import { storeImage, deleteMedia } from './media';
import { readDimension } from './form-utils';
import { isStateCode } from '../data/states';

export type AdminOfficeBearerRow = OfficeBearerRow & { published: number; updated_at: string; updated_by: string };

export type OfficeBearerInput = {
  name_en: string;
  name_hi: string;
  post_en: string;
  post_hi: string;
  state: string;
  published: number;
};

export type OfficeBearerFieldErrors = Partial<Record<keyof OfficeBearerInput | 'photo', string>>;

export type PhotoChange =
  | { kind: 'keep' }
  | { kind: 'remove' }
  | { kind: 'replace'; file: File; width: number | null; height: number | null };

const LIMITS = { name: 120, post: 120 };
const ADMIN_COLUMNS = `${OFFICE_BEARER_COLUMNS}, published, updated_at, updated_by`;

/** Everyone on the National Executive, hidden ones included, in display order. */
export async function listNationalExecutiveForAdmin(): Promise<AdminOfficeBearerRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${ADMIN_COLUMNS} FROM office_bearers WHERE org_id IS NULL ORDER BY sort_order, id LIMIT 500`,
  ).all<AdminOfficeBearerRow>();
  return results;
}

export async function countNationalExecutive(): Promise<{ total: number; hidden: number }> {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS total, COALESCE(SUM(published = 0), 0) AS hidden FROM office_bearers WHERE org_id IS NULL`,
  ).first<{ total: number; hidden: number }>();
  return row ?? { total: 0, hidden: 0 };
}

export async function getOfficeBearer(id: string | undefined): Promise<AdminOfficeBearerRow | null> {
  const n = Number(id);
  if (!Number.isSafeInteger(n) || n < 1) return null;
  return env.DB.prepare(`SELECT ${ADMIN_COLUMNS} FROM office_bearers WHERE id = ?1 AND org_id IS NULL`)
    .bind(n)
    .first<AdminOfficeBearerRow>();
}

/** Read, trim and validate the member form. The photo is checked but not stored here. */
export function parseOfficeBearerForm(
  form: FormData,
  existing?: AdminOfficeBearerRow,
): { input: OfficeBearerInput; errors: OfficeBearerFieldErrors; photo: PhotoChange } {
  const text = (name: string) => String(form.get(name) ?? '').trim().replace(/\s+/g, ' ');
  const errors: OfficeBearerFieldErrors = {};
  const state = text('state');
  const input: OfficeBearerInput = {
    name_en: text('name_en'),
    name_hi: text('name_hi'),
    post_en: text('post_en'),
    post_hi: text('post_hi'),
    state: state === '' || isStateCode(state) ? state : '',
    published: form.get('published') === 'on' ? 1 : 0,
  };

  const file = form.get('photo');
  let photo: PhotoChange = { kind: 'keep' };
  if (file instanceof File && file.size > 0) {
    photo = { kind: 'replace', file, width: readDimension(form.get('photo_width')), height: readDimension(form.get('photo_height')) };
  } else if (form.get('remove_photo') === 'on' && existing?.photo_key) {
    photo = { kind: 'remove' };
  }

  if (!input.name_en) errors.name_en = 'Enter the name in English.';
  else if (input.name_en.length > LIMITS.name) errors.name_en = `Keep the name under ${LIMITS.name} characters.`;
  if (input.name_hi.length > LIMITS.name) errors.name_hi = `Keep the name under ${LIMITS.name} characters.`;
  if (!input.post_en) errors.post_en = 'Enter the post in English, for example "General Secretary" or "Member".';
  else if (input.post_en.length > LIMITS.post) errors.post_en = `Keep the post under ${LIMITS.post} characters.`;
  if (input.post_hi.length > LIMITS.post) errors.post_hi = `Keep the post under ${LIMITS.post} characters.`;

  return { input, errors, photo };
}

/** Store a new photo if one was chosen. Returns the new key, or an error for the form. */
export async function applyPhotoUpload(
  photo: PhotoChange,
): Promise<{ ok: true; key: string | null } | { ok: false; error: string }> {
  if (photo.kind !== 'replace') return { ok: true, key: null };
  const stored = await storeImage(photo.file, 'people');
  return stored.ok ? { ok: true, key: stored.key } : stored;
}

/** Add a member at the end of the list. */
export async function createOfficeBearer(
  input: OfficeBearerInput,
  photoKey: string | null,
  size: { width: number | null; height: number | null },
  email: string,
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO office_bearers (org_id, name_en, name_hi, post_en, post_hi, state, photo_key, photo_width, photo_height,
                                 sort_order, published, updated_by)
     VALUES (NULL, ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8,
             (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM office_bearers WHERE org_id IS NULL), ?9, ?10)`,
  )
    .bind(input.name_en, input.name_hi, input.post_en, input.post_hi, input.state,
      photoKey ?? '', photoKey ? size.width : null, photoKey ? size.height : null, input.published, email)
    .run();
}

export async function updateOfficeBearer(
  existing: AdminOfficeBearerRow,
  input: OfficeBearerInput,
  photo: PhotoChange,
  newKey: string | null,
  email: string,
): Promise<void> {
  let key = existing.photo_key;
  let width = existing.photo_width;
  let height = existing.photo_height;
  if (photo.kind === 'remove') [key, width, height] = ['', null, null];
  if (photo.kind === 'replace' && newKey) [key, width, height] = [newKey, photo.width, photo.height];

  await env.DB.prepare(
    `UPDATE office_bearers SET name_en = ?2, name_hi = ?3, post_en = ?4, post_hi = ?5, state = ?6,
            photo_key = ?7, photo_width = ?8, photo_height = ?9, published = ?10,
            updated_at = datetime('now'), updated_by = ?11
      WHERE id = ?1`,
  )
    .bind(existing.id, input.name_en, input.name_hi, input.post_en, input.post_hi, input.state,
      key, width, height, input.published, email)
    .run();

  // Only remove the old file once the database no longer points at it.
  if (existing.photo_key && existing.photo_key !== key) await deleteMedia(existing.photo_key);
}

export async function deleteOfficeBearer(existing: AdminOfficeBearerRow): Promise<void> {
  await env.DB.prepare(`DELETE FROM office_bearers WHERE id = ?1`).bind(existing.id).run();
  await deleteMedia(existing.photo_key);
}

/**
 * Move one member up or down (or to the top or bottom). The whole list is renumbered 1, 2, 3…
 * so the order stays tidy even after deletions.
 */
export async function moveOfficeBearer(id: number, to: 'up' | 'down' | 'top' | 'bottom'): Promise<boolean> {
  const { results } = await env.DB.prepare(
    `SELECT id FROM office_bearers WHERE org_id IS NULL ORDER BY sort_order, id`,
  ).all<{ id: number }>();
  const ids = results.map((r) => r.id);
  const from = ids.indexOf(id);
  if (from === -1) return false;
  const target = { up: from - 1, down: from + 1, top: 0, bottom: ids.length - 1 }[to];
  if (target < 0 || target >= ids.length || target === from) return false;
  ids.splice(from, 1);
  ids.splice(target, 0, id);
  await env.DB.batch(
    ids.map((rowId, i) => env.DB.prepare(`UPDATE office_bearers SET sort_order = ?2 WHERE id = ?1`).bind(rowId, i + 1)),
  );
  return true;
}
