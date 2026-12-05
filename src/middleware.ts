import { defineMiddleware } from 'astro:middleware';
import { authenticateAdmin } from './lib/auth';

const isAdminPath = (pathname: string) => pathname === '/admin' || pathname.startsWith('/admin/');

function deniedPage(status: number, reason: string): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Admin sign-in required</title>
<style>body{margin:0;font-family:system-ui,sans-serif;background:#9F121B;color:#fff;display:grid;place-items:center;min-height:100dvh}main{max-width:32rem;padding:2rem}h1{font-size:2rem;margin:0 0 .5rem}a{color:#fff}</style></head>
<body><main><h1>Admin sign-in required</h1><p>${reason.replace(/[<>&]/g, '')}</p><p><a href="/">Back to the website</a></p></main></body></html>`;
  return new Response(html, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
  });
}

// Sent with every response: no MIME sniffing, no framing by other sites, and only the origin as referrer.
function setBaseHeaders(response: Response): Response {
  try {
    response.headers.set('x-content-type-options', 'nosniff');
    if (!response.headers.has('x-frame-options')) response.headers.set('x-frame-options', 'SAMEORIGIN');
    if (!response.headers.has('referrer-policy')) response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
    response.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
  } catch {
    // Some responses (for example Response.redirect) have read-only headers; they need none of these.
  }
  return response;
}

// The site's one address. The other domains we own send visitors here, so search engines see one site
// (canonical links, the sitemap and robots.txt are all built from the address the visitor used).
const PRIMARY_HOST = 'aisgef.org';
const REDIRECT_HOSTS = new Set(['www.aisgef.org', 'aisgef.com', 'www.aisgef.com', 'aisgef.in', 'www.aisgef.in']);

export const onRequest = defineMiddleware(async (context, next) => {
  if (REDIRECT_HOSTS.has(context.url.hostname)) {
    const target = new URL(context.url.pathname + context.url.search, `https://${PRIMARY_HOST}`);
    return new Response(null, { status: 301, headers: { location: target.href } });
  }

  if (!isAdminPath(context.url.pathname)) return setBaseHeaders(await next());

  const result = await authenticateAdmin(context.request);
  if (!result.ok) return deniedPage(result.status, result.reason);

  context.locals.admin = result.admin;
  const response = await next();

  // Admin pages are private: never cache, never index, never frame.
  response.headers.set('cache-control', 'no-store');
  response.headers.set('x-robots-tag', 'noindex, nofollow');
  response.headers.set('x-frame-options', 'DENY');
  response.headers.set('referrer-policy', 'same-origin');
  return setBaseHeaders(response);
});
