import { env } from 'cloudflare:workers';
import { VIDEO_SELECT, YOUTUBE_ID, type VideoRow, type CategoryRow } from './videos';
import { SLUG_MAX, slugify, isRealDate } from './form-utils';

export type AdminVideoRow = VideoRow & { published: number; updated_by: string; channel_id: number | null; channel_title: string | null };

export type VideoInput = {
  youtube_id: string;
  video_date: string;
  title_en: string;
  title_hi: string;
  description_en: string;
  description_hi: string;
  category_id: number | null;
  published: number;
  /** 1 = vertical (tall), 0 = wide, null = not known yet. Only the edit form changes it. */
  is_vertical: number | null;
};

export type VideoFieldErrors = Partial<Record<keyof VideoInput | 'link', string>>;

const LIMITS = { title: 200, description: 1000, category: 60 };

const ADMIN_SELECT = VIDEO_SELECT.replace(
  'v.updated_at,',
  'v.updated_at, v.published, v.updated_by, v.channel_id, (SELECT y.title FROM youtube_channels y WHERE y.id = v.channel_id) AS channel_title,',
);

/* ---------- Reading a YouTube link ---------- */

/**
 * The video ID from anything an admin is likely to paste: a watch, share, Shorts, live or embed link
 * (with or without "www.", "m." or "music."), or the bare 11-character ID. Returns null otherwise.
 */
export function parseYouTubeId(raw: string): string | null {
  const value = raw.trim();
  if (YOUTUBE_ID.test(value)) return value;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  let id: string | null = null;
  if (host === 'youtu.be') {
    id = url.pathname.split('/')[1] ?? null;
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else {
      const match = url.pathname.match(/^\/(?:shorts|live|embed|v)\/([^/]+)/);
      id = match?.[1] ?? null;
    }
  }
  return id && YOUTUBE_ID.test(id) ? id : null;
}

export type LookupResult =
  | { status: 'found'; title: string; channel: string }
  | { status: 'missing' }
  | { status: 'blocked' }
  | { status: 'unreachable' };

/**
 * Ask YouTube's public oEmbed service for the video's title. It also tells us whether the video
 * can be shown on other websites: private videos and videos with embedding turned off answer 401/403.
 */
export async function lookupYouTube(id: string): Promise<LookupResult> {
  const target = encodeURIComponent(`https://www.youtube.com/watch?v=${id}`);
  try {
    const res = await fetch(`https://www.youtube.com/oembed?url=${target}&format=json`, {
      signal: AbortSignal.timeout(6000),
    });
    if (res.status === 401 || res.status === 403) return { status: 'blocked' };
    if (res.status === 400 || res.status === 404) return { status: 'missing' };
    if (!res.ok) return { status: 'unreachable' };
    const data = (await res.json()) as { title?: unknown; author_name?: unknown };
    return {
      status: 'found',
      title: typeof data.title === 'string' ? data.title.trim().slice(0, LIMITS.title) : '',
      channel: typeof data.author_name === 'string' ? data.author_name.trim() : '',
    };
  } catch {
    return { status: 'unreachable' };
  }
}

/** Whether YouTube has the large 1280 px thumbnail (only HD uploads do). */
export async function hasMaxresThumb(id: string): Promise<boolean> {
  try {
    const res = await fetch(`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`, {
      method: 'HEAD',
      signal: AbortSignal.timeout(4000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

const YT_HEADERS = { 'Accept-Language': 'en', Cookie: 'SOCS=CAI; CONSENT=YES+1' };

/**
 * Whether the video is a YouTube Short: youtube.com/shorts/<id> opens for a Short, and redirects to
 * /watch for any other video. Null when YouTube answers anything else (a consent page, an error).
 */
export async function checkIsShort(id: string): Promise<boolean | null> {
  try {
    const res = await fetch(`https://www.youtube.com/shorts/${id}`, {
      method: 'HEAD', redirect: 'manual', headers: YT_HEADERS, signal: AbortSignal.timeout(5000),
    });
    if (res.status === 200) return true;
    if (res.status >= 300 && res.status < 400 && /\/watch\?v=/.test(res.headers.get('location') ?? '')) return false;
    return null;
  } catch {
    return null;
  }
}

/**
 * Whether the video is vertical (taller than wide). Shorts always are. Longer videos filmed upright are
 * found from the size of the video streams listed in its YouTube page. Null when neither answer came back;
 * the scheduled job asks again later, and an admin can set it on the edit page.
 */
export async function checkIsVertical(id: string): Promise<boolean | null> {
  const short = await checkIsShort(id);
  if (short) return true;
  try {
    const res = await fetch(`https://www.youtube.com/watch?v=${id}`, { headers: YT_HEADERS, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const html = await res.text();
    const m = html.match(/"adaptiveFormats":\[\{"itag":\d+,"mimeType":"video\/.*?"width":(\d+),"height":(\d+)/);
    return m ? Number(m[2]) > Number(m[1]) : null;
  } catch {
    return null;
  }
}

export const LOOKUP_MESSAGES = {
  missing: 'YouTube says this video doesn’t exist. Check the link, or open it on YouTube to make sure it still plays.',
  blocked: 'This video is private, or its owner has turned off playing it on other websites. Make it public or unlisted and allow embedding in YouTube Studio, or choose another video.',
  unreachable: 'YouTube couldn’t be reached to fetch the title. You can type the title yourself.',
} as const;

/* ---------- Videos ---------- */

export async function listAllVideos(): Promise<AdminVideoRow[]> {
  const { results } = await env.DB.prepare(
    `${ADMIN_SELECT} ORDER BY v.video_date DESC, v.id DESC LIMIT 1000`,
  ).all<AdminVideoRow>();
  return results;
}

export async function countVideos(): Promise<{ total: number; drafts: number; categories: number }> {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS total, COALESCE(SUM(published = 0), 0) AS drafts,
            (SELECT COUNT(*) FROM video_categories) AS categories FROM videos`,
  ).first<{ total: number; drafts: number; categories: number }>();
  return row ?? { total: 0, drafts: 0, categories: 0 };
}

export async function getVideoForEdit(id: number): Promise<AdminVideoRow | null> {
  if (!Number.isSafeInteger(id) || id < 1) return null;
  return env.DB.prepare(`${ADMIN_SELECT} WHERE v.id = ?1`).bind(id).first<AdminVideoRow>();
}

export async function findVideoByYouTubeId(youtubeId: string): Promise<{ id: number; title_en: string } | null> {
  return env.DB.prepare(`SELECT id, title_en FROM videos WHERE youtube_id = ?1`).bind(youtubeId).first();
}

/** The message shown when a video is already on the site, with a link to it in the admin. */
export function duplicateMessage(existing: { id: number; title_en: string }): string {
  return `This video is already on the website as "${existing.title_en}".`;
}

/** Read, trim and validate the video details form. */
export async function parseVideoForm(
  form: FormData,
  categories: CategoryRow[],
  existing?: AdminVideoRow,
): Promise<{ input: VideoInput; errors: VideoFieldErrors }> {
  const text = (name: string) => String(form.get(name) ?? '').trim();
  const errors: VideoFieldErrors = {};
  const categoryRaw = Number(text('category_id'));
  const input: VideoInput = {
    youtube_id: existing ? existing.youtube_id : text('youtube_id'),
    video_date: text('video_date'),
    title_en: text('title_en'),
    title_hi: text('title_hi'),
    description_en: text('description_en'),
    description_hi: text('description_hi'),
    category_id: categories.some((c) => c.id === categoryRaw) ? categoryRaw : null,
    published: form.get('published') === 'on' ? 1 : 0,
    // Unticked keeps "not known yet" as it was, so the automatic check can still answer.
    is_vertical: form.get('is_vertical') === 'on' ? 1 : existing?.is_vertical === null ? null : 0,
  };

  if (!existing) {
    if (!YOUTUBE_ID.test(input.youtube_id)) errors.link = 'Paste the YouTube link again.';
    else {
      const dup = await findVideoByYouTubeId(input.youtube_id);
      if (dup) errors.link = duplicateMessage(dup);
    }
  }
  if (!input.title_en) errors.title_en = 'Enter the English title.';
  else if (input.title_en.length > LIMITS.title) errors.title_en = `Keep the title under ${LIMITS.title} characters.`;
  if (input.title_hi.length > LIMITS.title) errors.title_hi = `Keep the title under ${LIMITS.title} characters.`;
  if (input.description_en.length > LIMITS.description) errors.description_en = `Keep the description under ${LIMITS.description} characters.`;
  if (input.description_hi.length > LIMITS.description) errors.description_hi = `Keep the description under ${LIMITS.description} characters.`;
  if (!isRealDate(input.video_date)) errors.video_date = 'Enter a real date.';

  return { input, errors };
}

export async function createVideo(input: VideoInput, email: string): Promise<number> {
  const [maxres, vertical] = await Promise.all([hasMaxresThumb(input.youtube_id), checkIsVertical(input.youtube_id)]);
  const row = await env.DB.prepare(
    `INSERT INTO videos (youtube_id, video_date, title_en, title_hi, description_en, description_hi, category_id, has_maxres, published, updated_by, is_vertical)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11) RETURNING id`,
  )
    .bind(input.youtube_id, input.video_date, input.title_en, input.title_hi, input.description_en, input.description_hi,
      input.category_id, maxres ? 1 : 0, input.published, email, vertical === null ? null : vertical ? 1 : 0)
    .first<{ id: number }>();
  // Added again by hand: forget that it was once removed.
  await env.DB.prepare(`DELETE FROM video_skips WHERE youtube_id = ?1`).bind(input.youtube_id).run();
  return row!.id;
}

export async function updateVideo(video: AdminVideoRow, input: VideoInput, email: string): Promise<void> {
  await env.DB.prepare(
    `UPDATE videos SET video_date = ?2, title_en = ?3, title_hi = ?4, description_en = ?5, description_hi = ?6,
            category_id = ?7, published = ?8, updated_at = datetime('now'), updated_by = ?9, is_vertical = ?10
      WHERE id = ?1`,
  )
    .bind(video.id, input.video_date, input.title_en, input.title_hi, input.description_en, input.description_hi,
      input.category_id, input.published, email, input.is_vertical)
    .run();
}

/** Remove a video from the website; a connected YouTube channel won't add it back. */
export async function deleteVideo(video: AdminVideoRow): Promise<void> {
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM videos WHERE id = ?1`).bind(video.id),
    env.DB.prepare(`INSERT OR IGNORE INTO video_skips (youtube_id) VALUES (?1)`).bind(video.youtube_id),
  ]);
}

/* ---------- Categories ---------- */

export type AdminCategoryRow = CategoryRow & { video_count: number };

export async function listCategories(): Promise<AdminCategoryRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT c.id, c.slug, c.name_en, c.name_hi, c.sort_order,
            (SELECT COUNT(*) FROM videos v WHERE v.category_id = c.id) AS video_count
       FROM video_categories c ORDER BY c.sort_order, c.name_en`,
  ).all<AdminCategoryRow>();
  return results;
}

/** Add a category. Its address comes from the English name, made unique with a number if needed. */
export async function addCategory(form: FormData): Promise<{ error: string | null; name_en: string; name_hi: string }> {
  const nameEn = String(form.get('name_en') ?? '').trim();
  const nameHi = String(form.get('name_hi') ?? '').trim();
  const result = (error: string | null) => ({ error, name_en: nameEn, name_hi: nameHi });
  if (!nameEn) return result('Enter the English name of the category.');
  if (nameEn.length > LIMITS.category || nameHi.length > LIMITS.category) {
    return result(`Keep category names under ${LIMITS.category} characters.`);
  }
  const base = slugify(nameEn).slice(0, SLUG_MAX - 4).replace(/-+$/, '');
  if (!base) return result('Write the English name with English letters or numbers.');

  const { results } = await env.DB.prepare(
    `SELECT slug, name_en FROM video_categories WHERE slug = ?1 OR slug LIKE ?2 OR lower(name_en) = lower(?3)`,
  )
    .bind(base, `${base}-%`, nameEn)
    .all<{ slug: string; name_en: string }>();
  const same = results.find((r) => r.name_en.toLowerCase() === nameEn.toLowerCase());
  if (same) return result(`There is already a category called "${same.name_en}".`);
  const taken = new Set(results.map((r) => r.slug));
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;

  await env.DB.prepare(
    `INSERT INTO video_categories (slug, name_en, name_hi, sort_order)
     VALUES (?1, ?2, ?3, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM video_categories))`,
  )
    .bind(slug, nameEn, nameHi)
    .run();
  return result(null);
}

/** Save names and order of every category, and delete the ticked ones (their videos keep no category). */
export async function saveCategories(form: FormData): Promise<{ errors: Record<number, string>; deleted: number }> {
  const categories = await listCategories();
  const errors: Record<number, string> = {};
  const statements: D1PreparedStatement[] = [];
  let deleted = 0;
  for (const c of categories) {
    if (!form.has(`name_en_${c.id}`)) continue; // added in another tab meanwhile
    if (form.get(`delete_${c.id}`) === 'on') {
      deleted++;
      statements.push(
        env.DB.prepare(`UPDATE videos SET category_id = NULL WHERE category_id = ?1`).bind(c.id),
        env.DB.prepare(`DELETE FROM video_categories WHERE id = ?1`).bind(c.id),
      );
      continue;
    }
    const nameEn = String(form.get(`name_en_${c.id}`) ?? '').trim();
    const nameHi = String(form.get(`name_hi_${c.id}`) ?? '').trim();
    const order = Number.parseInt(String(form.get(`sort_${c.id}`) ?? ''), 10);
    if (!nameEn) errors[c.id] = 'Enter the English name.';
    else if (nameEn.length > LIMITS.category || nameHi.length > LIMITS.category) {
      errors[c.id] = `Keep names under ${LIMITS.category} characters.`;
    }
    statements.push(
      env.DB.prepare(`UPDATE video_categories SET name_en = ?2, name_hi = ?3, sort_order = ?4 WHERE id = ?1`)
        .bind(c.id, nameEn, nameHi, Number.isFinite(order) ? Math.max(0, Math.min(order, 999)) : c.sort_order),
    );
  }
  if (Object.keys(errors).length > 0) return { errors, deleted: 0 };
  if (statements.length > 0) await env.DB.batch(statements);
  return { errors: {}, deleted };
}
