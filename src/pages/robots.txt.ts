import type { APIRoute } from 'astro';

// Search engines may read every public page; the admin panel and internal endpoints are off limits.
export const GET: APIRoute = ({ url }) =>
  new Response(`User-agent: *\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${url.origin}/sitemap.xml\n`, {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=86400' },
  });
