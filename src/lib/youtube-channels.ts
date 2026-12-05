import { env } from 'cloudflare:workers';
import { YOUTUBE_ID } from './videos';
import { parseYouTubeId, lookupYouTube, hasMaxresThumb, checkIsVertical } from './admin-videos';

/*
 * YouTube channels whose uploads appear on the website by themselves.
 * Each channel's public feed (https://www.youtube.com/feeds/videos.xml?channel_id=…) lists its latest 15 videos,
 * Shorts and live streams included. A scheduled job (src/worker.ts) reads every feed every 15 minutes and adds
 * the videos the website doesn't have yet. No API key is needed.
 */

export const CHANNEL_ID = /^UC[A-Za-z0-9_-]{22}$/;
/** Shown as "updated by" on imported videos; while it is still this, the next check refreshes the title. */
export const SYNC_USER = 'YouTube';

export type ChannelRow = {
  id: number;
  channel_id: string;
  title: string;
  url: string;
  category_id: number | null;
  last_checked_at: string | null;
  last_error: string;
  last_added: number;
  video_count: number;
};

/** isShort: the feed links a Short to youtube.com/shorts/<id> and any other video to /watch?v=<id>. */
export type FeedEntry = { youtubeId: string; title: string; published: string; description: string; isShort: boolean };

const TIMEOUT = 8000;
// Skip YouTube's cookie-consent page, which some regions get instead of the channel page.
const PAGE_HEADERS = { 'Accept-Language': 'en', Cookie: 'SOCS=CAI; CONSENT=YES+1' };

export async function listChannels(): Promise<ChannelRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT c.*, (SELECT COUNT(*) FROM videos v WHERE v.channel_id = c.id) AS video_count
       FROM youtube_channels c ORDER BY c.id`,
  ).all<ChannelRow>();
  return results;
}

export async function getChannel(id: number): Promise<ChannelRow | null> {
  if (!Number.isSafeInteger(id) || id < 1) return null;
  return env.DB.prepare(
    `SELECT c.*, (SELECT COUNT(*) FROM videos v WHERE v.channel_id = c.id) AS video_count FROM youtube_channels c WHERE c.id = ?1`,
  )
    .bind(id)
    .first<ChannelRow>();
}

/* ---------- Finding the channel from what the admin pasted ---------- */

function decodeXml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

const tag = (xml: string, name: string) => {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return m ? decodeXml(m[1]).trim() : '';
};

/** Read a channel's feed: its name and latest videos (newest first). */
export async function fetchFeed(channelId: string): Promise<{ ok: true; title: string; entries: FeedEntry[] } | { ok: false; error: string }> {
  let res: Response;
  try {
    res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, { signal: AbortSignal.timeout(TIMEOUT) });
  } catch {
    return { ok: false, error: 'YouTube could not be reached.' };
  }
  if (res.status === 404) return { ok: false, error: 'YouTube says this channel does not exist.' };
  if (!res.ok) return { ok: false, error: `YouTube answered with an error (${res.status}).` };
  const xml = await res.text();
  const [head, ...parts] = xml.split('<entry>');
  const entries = parts
    .map((p) => ({
      youtubeId: tag(p, 'yt:videoId'),
      title: tag(p, 'title'),
      published: tag(p, 'published'),
      description: tag(p, 'media:description'),
      isShort: /<link rel="alternate" href="https:\/\/www\.youtube\.com\/shorts\//.test(p),
    }))
    .filter((e) => YOUTUBE_ID.test(e.youtubeId) && e.title);
  return { ok: true, title: tag(head, 'title'), entries };
}

/** Find the "UC…" ID in a channel page's HTML. */
async function channelIdFromPage(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { headers: PAGE_HEADERS, signal: AbortSignal.timeout(TIMEOUT) });
    if (!res.ok) return null;
    const html = await res.text();
    const m = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[A-Za-z0-9_-]{22})"/)
      ?? html.match(/"externalId":"(UC[A-Za-z0-9_-]{22})"/)
      ?? html.match(/<meta itemprop="identifier" content="(UC[A-Za-z0-9_-]{22})"/);
    return m?.[1] ?? null;
  } catch {
    return null;
  }
}

/**
 * The channel ID from anything an admin is likely to paste: a channel link (youtube.com/@name, /channel/UC…,
 * /c/name, /user/name), "@name", the bare UC… ID, or a link to one of the channel's videos.
 */
export async function resolveChannel(raw: string): Promise<{ ok: true; channelId: string } | { ok: false; error: string }> {
  const value = raw.trim();
  const notFound = { ok: false as const, error: 'No YouTube channel was found at that link. Open the channel on YouTube and copy the address from the browser.' };
  if (!value) return { ok: false, error: 'Paste the link to the YouTube channel.' };
  if (CHANNEL_ID.test(value)) return { ok: true, channelId: value };
  if (/^@[\w.-]{3,30}$/.test(value)) {
    const id = await channelIdFromPage(`https://www.youtube.com/${value}`);
    return id ? { ok: true, channelId: id } : notFound;
  }
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return notFound;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, '');
  if (host !== 'youtube.com' && host !== 'youtu.be') return { ok: false, error: 'That is not a YouTube link.' };

  const direct = url.pathname.match(/^\/channel\/(UC[A-Za-z0-9_-]{22})/);
  if (direct) return { ok: true, channelId: direct[1] };
  const page = url.pathname.match(/^\/(@[^/]+|c\/[^/]+|user\/[^/]+)/);
  if (page) {
    const id = await channelIdFromPage(`https://www.youtube.com/${page[1]}`);
    return id ? { ok: true, channelId: id } : notFound;
  }
  // A link to a video: find the channel that posted it.
  const videoId = parseYouTubeId(value);
  if (videoId) {
    try {
      const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`, {
        signal: AbortSignal.timeout(TIMEOUT),
      });
      const author = res.ok ? ((await res.json()) as { author_url?: string }).author_url : undefined;
      if (author) return resolveChannel(author);
    } catch {
      /* fall through */
    }
  }
  return notFound;
}

/* ---------- Adding the channel's videos ---------- */

const DEVANAGARI = /[ऀ-ॿ]/;

/** The first paragraph of a YouTube description, without the links and hashtags that usually follow. */
export function shortDescription(text: string): string {
  const first = text.replace(/\r/g, '').split(/\n\s*\n/)[0]?.trim() ?? '';
  if (first.length <= 500) return first;
  const cut = first.slice(0, 500);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 400))}…`;
}

const indiaDate = (iso: string) => {
  const d = new Date(iso);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(Number.isNaN(d.getTime()) ? new Date() : d);
};

/** Read one channel's feed and add the videos the website doesn't have yet. Returns how many were added. */
export async function syncChannel(ch: Pick<ChannelRow, 'id' | 'channel_id' | 'category_id'>): Promise<{ added: number; error: string }> {
  const feed = await fetchFeed(ch.channel_id);
  if (!feed.ok) {
    await env.DB.prepare(`UPDATE youtube_channels SET last_checked_at = datetime('now'), last_error = ?2, last_added = 0 WHERE id = ?1`)
      .bind(ch.id, feed.error)
      .run();
    return { added: 0, error: feed.error };
  }

  const ids = JSON.stringify(feed.entries.map((e) => e.youtubeId));
  const [known, skipped] = await env.DB.batch([
    env.DB.prepare(`SELECT youtube_id, channel_id, updated_by, title_en, description_en, is_vertical FROM videos WHERE youtube_id IN (SELECT value FROM json_each(?1))`).bind(ids),
    env.DB.prepare(`SELECT youtube_id FROM video_skips WHERE youtube_id IN (SELECT value FROM json_each(?1))`).bind(ids),
  ]);
  type Known = { youtube_id: string; channel_id: number | null; updated_by: string; title_en: string; description_en: string; is_vertical: number | null };
  const have = new Map((known.results as Known[]).map((k) => [k.youtube_id, k]));
  const skip = new Set((skipped.results as { youtube_id: string }[]).map((s) => s.youtube_id));

  const statements: D1PreparedStatement[] = [];
  let added = 0;
  for (const e of feed.entries) {
    const title = e.title.slice(0, 200);
    const description = shortDescription(e.description);
    const existing = have.get(e.youtubeId);
    if (existing) {
      // A Short is vertical; anything else is left to checkUnknownVertical and the admin.
      if (e.isShort && existing.is_vertical === null) {
        statements.push(env.DB.prepare(`UPDATE videos SET is_vertical = 1 WHERE youtube_id = ?1`).bind(e.youtubeId));
      }
      // Follow changes made on YouTube until an admin edits the video here.
      if (existing.channel_id !== null && existing.updated_by === SYNC_USER && (existing.title_en !== title || existing.description_en !== description)) {
        statements.push(
          env.DB.prepare(`UPDATE videos SET title_en = ?2, title_hi = ?3, description_en = ?4, updated_at = datetime('now') WHERE youtube_id = ?1 AND updated_by = ?5`)
            .bind(e.youtubeId, title, DEVANAGARI.test(title) ? title : '', description, SYNC_USER),
        );
      }
      continue;
    }
    if (skip.has(e.youtubeId)) continue;
    // A video that can't be played on other websites is added as a draft, so it doesn't show a broken player.
    const [lookup, maxres, vertical] = await Promise.all([
      lookupYouTube(e.youtubeId), hasMaxresThumb(e.youtubeId), e.isShort ? true : checkIsVertical(e.youtubeId),
    ]);
    statements.push(
      env.DB.prepare(
        `INSERT OR IGNORE INTO videos (youtube_id, video_date, title_en, title_hi, description_en, category_id, has_maxres, published, updated_by, channel_id, is_vertical)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`,
      ).bind(e.youtubeId, indiaDate(e.published), title, DEVANAGARI.test(title) ? title : '', description, ch.category_id,
        maxres ? 1 : 0, lookup.status === 'blocked' ? 0 : 1, SYNC_USER, ch.id, vertical === null ? null : vertical ? 1 : 0),
    );
    added++;
  }
  statements.push(
    env.DB.prepare(`UPDATE youtube_channels SET title = ?2, last_checked_at = datetime('now'), last_error = '', last_added = ?3 WHERE id = ?1`)
      .bind(ch.id, feed.title.slice(0, 200), added),
  );
  await env.DB.batch(statements);
  return { added, error: '' };
}

/** Check every channel, then a few videos not yet known to be vertical or wide. Run by the schedule in src/worker.ts. */
export async function syncAllChannels(): Promise<void> {
  const { results } = await env.DB.prepare(`SELECT id, channel_id, category_id FROM youtube_channels`).all<Pick<ChannelRow, 'id' | 'channel_id' | 'category_id'>>();
  for (const ch of results) {
    try {
      await syncChannel(ch);
    } catch (err) {
      console.error('YouTube channel check failed', ch.channel_id, err);
    }
  }
  try {
    await checkUnknownVertical();
  } catch (err) {
    console.error('Vertical video check failed', err);
  }
}

/** Videos added before vertical ones were told apart, or whose check failed: ask YouTube, newest first, 10 at a time. */
export async function checkUnknownVertical(limit = 10): Promise<number> {
  const { results } = await env.DB.prepare(`SELECT youtube_id FROM videos WHERE is_vertical IS NULL ORDER BY video_date DESC, id DESC LIMIT ?1`)
    .bind(limit)
    .all<{ youtube_id: string }>();
  const answers = await Promise.all(results.map(async (r) => ({ id: r.youtube_id, vertical: await checkIsVertical(r.youtube_id) })));
  const known = answers.filter((a) => a.vertical !== null);
  if (known.length) {
    await env.DB.batch(known.map((a) => env.DB.prepare(`UPDATE videos SET is_vertical = ?2 WHERE youtube_id = ?1`).bind(a.id, a.vertical ? 1 : 0)));
  }
  return known.length;
}

/* ---------- Admin ---------- */

export async function addChannel(
  raw: string,
  categoryId: number | null,
  email: string,
): Promise<{ ok: true; id: number; added: number; error: string } | { ok: false; error: string }> {
  const found = await resolveChannel(raw);
  if (!found.ok) return found;
  const dup = await env.DB.prepare(`SELECT title FROM youtube_channels WHERE channel_id = ?1`).bind(found.channelId).first<{ title: string }>();
  if (dup) return { ok: false, error: `This channel is already connected${dup.title ? ` ("${dup.title}")` : ''}.` };
  const feed = await fetchFeed(found.channelId);
  if (!feed.ok) return { ok: false, error: feed.error };
  const row = await env.DB.prepare(
    `INSERT INTO youtube_channels (channel_id, title, url, category_id, updated_by) VALUES (?1, ?2, ?3, ?4, ?5) RETURNING id`,
  )
    .bind(found.channelId, feed.title.slice(0, 200), raw.trim().slice(0, 300), categoryId, email)
    .first<{ id: number }>();
  const result = await syncChannel({ id: row!.id, channel_id: found.channelId, category_id: categoryId });
  return { ok: true, id: row!.id, ...result };
}

export async function setChannelCategory(id: number, categoryId: number | null): Promise<void> {
  await env.DB.prepare(`UPDATE youtube_channels SET category_id = ?2 WHERE id = ?1`).bind(id, categoryId).run();
}

/** Disconnect a channel. Its videos stay on the website as if added by hand, unless `removeVideos`. */
export async function removeChannel(id: number, removeVideos: boolean): Promise<void> {
  await env.DB.batch([
    removeVideos
      ? env.DB.prepare(`DELETE FROM videos WHERE channel_id = ?1`).bind(id)
      : env.DB.prepare(`UPDATE videos SET channel_id = NULL WHERE channel_id = ?1`).bind(id),
    env.DB.prepare(`DELETE FROM youtube_channels WHERE id = ?1`).bind(id),
  ]);
}
