/** Small helpers shared by the admin forms. */

export const SLUG_MAX = 80;
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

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
    .slice(0, SLUG_MAX)
    .replace(/-+$/, '');
}

/** A real calendar date written as YYYY-MM-DD, from 1950 on. */
export function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value) && d.getUTCFullYear() >= 1950;
}

/** A positive pixel size from a form field, or null. */
export function readDimension(value: FormDataEntryValue | null): number | null {
  const n = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(n) && n > 0 && n <= 20_000 ? n : null;
}
