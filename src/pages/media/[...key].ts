import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { MEDIA_KEY } from '../../lib/media';

/** Serves uploaded images from R2. Keys are random and never reused, so responses cache for a year. */
export const GET: APIRoute = async ({ params, request }) => {
  const key = params.key ?? '';
  if (!MEDIA_KEY.test(key)) return new Response('Not found', { status: 404 });

  const object = await env.MEDIA.get(key, { onlyIf: request.headers });
  if (!object) return new Response('Not found', { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', 'public, max-age=31536000, immutable');
  headers.set('x-content-type-options', 'nosniff');

  // A conditional request matched the stored file: no body was fetched.
  if (!('body' in object)) return new Response(null, { status: 304, headers });
  return new Response(object.body, { headers });
};
