import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { MEDIA_KEY } from '../../lib/media';

/**
 * Serves uploaded images and PDFs from R2. Keys are random and never reused, so responses cache for a year.
 * Range requests are answered with 206, which lets the book reader fetch only the pages it shows
 * instead of downloading a whole PDF first.
 */
export const GET: APIRoute = async ({ params, request }) => {
  const key = params.key ?? '';
  if (!MEDIA_KEY.test(key)) return new Response('Not found', { status: 404 });

  const wantsRange = request.headers.has('range');
  let object: R2Object | R2ObjectBody | null;
  try {
    object = await env.MEDIA.get(key, { onlyIf: request.headers, ...(wantsRange ? { range: request.headers } : {}) });
  } catch {
    // An unsatisfiable or malformed range.
    const head = await env.MEDIA.head(key);
    if (!head) return new Response('Not found', { status: 404 });
    return new Response(null, { status: 416, headers: { 'content-range': `bytes */${head.size}` } });
  }
  if (!object) return new Response('Not found', { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', 'public, max-age=31536000, immutable');
  headers.set('x-content-type-options', 'nosniff');
  headers.set('accept-ranges', 'bytes');

  // A conditional request matched the stored file: no body was fetched.
  if (!('body' in object)) return new Response(null, { status: 304, headers });

  const range = object.range as { offset?: number; length?: number; suffix?: number } | undefined;
  if (wantsRange && range) {
    const size = object.size;
    const offset = range.suffix !== undefined ? size - range.suffix : (range.offset ?? 0);
    const length = range.suffix !== undefined ? range.suffix : (range.length ?? size - offset);
    if (offset > 0 || length < size) {
      headers.set('content-range', `bytes ${offset}-${offset + length - 1}/${size}`);
      headers.set('content-length', String(length));
      return new Response(object.body, { status: 206, headers });
    }
  }
  headers.set('content-length', String(object.size));
  return new Response(object.body, { headers });
};
