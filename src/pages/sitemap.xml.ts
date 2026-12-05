import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { VISIBLE } from '../lib/publications';

/*
 * sitemap.xml for search engines: every public page, each listed with its English and Hindi address
 * (hreflang), so Google knows which pages are translations of each other. Drafts and hidden items are left out.
 */
export const GET: APIRoute = async ({ url }) => {
  const site = url.origin;
  const [pages, news, albums, pubs, mags, issues, orgs, demands] = await env.DB.batch([
    env.DB.prepare(`SELECT slug, updated_at FROM pages WHERE published = 1`),
    env.DB.prepare(`SELECT slug, updated_at FROM news WHERE published = 1`),
    env.DB.prepare(`SELECT slug, updated_at FROM albums a WHERE published = 1 AND EXISTS (SELECT 1 FROM photos WHERE album_id = a.id)`),
    env.DB.prepare(`SELECT slug, updated_at FROM publications WHERE ${VISIBLE} AND magazine_id IS NULL`),
    env.DB.prepare(`SELECT m.slug, MAX(p.updated_at) AS updated_at FROM magazines m JOIN publications p ON p.magazine_id = m.id
                     WHERE m.published = 1 AND p.published = 1 AND p.pdf_key != '' GROUP BY m.id`),
    env.DB.prepare(`SELECT m.slug AS mag, p.issue_key, p.updated_at FROM publications p JOIN magazines m ON m.id = p.magazine_id
                     WHERE m.published = 1 AND p.published = 1 AND p.pdf_key != ''`),
    env.DB.prepare(`SELECT slug, state, updated_at FROM organisations WHERE published = 1`),
    env.DB.prepare(`SELECT slug, updated_at FROM demands WHERE published = 1`),
  ]);
  type Row = { slug: string; updated_at: string | null };
  const entries = new Map<string, string | null>();
  const add = (path: string, updated: string | null = null) => {
    const prev = entries.get(path);
    if (prev === undefined || (updated && (!prev || updated > prev))) entries.set(path, updated);
  };

  for (const path of ['/', '/demands', '/national-executive', '/affiliates', '/news', '/events', '/gallery', '/videos', '/publications', '/contact']) add(path);
  for (const r of pages.results as Row[]) add(`/${r.slug}`, r.updated_at);
  for (const r of news.results as Row[]) add(`/news/${r.slug}`, r.updated_at);
  for (const r of demands.results as Row[]) {
    add(`/demands/${r.slug}`, r.updated_at);
    add('/demands', r.updated_at);
  }
  for (const r of albums.results as Row[]) add(`/gallery/${r.slug}`, r.updated_at);
  for (const r of pubs.results as Row[]) add(`/publications/${r.slug}`, r.updated_at);
  for (const r of mags.results as Row[]) add(`/magazines/${r.slug}`, r.updated_at);
  for (const r of issues.results as { mag: string; issue_key: string; updated_at: string }[]) add(`/magazines/${r.mag}/${r.issue_key}`, r.updated_at);
  for (const r of orgs.results as (Row & { state: string })[]) {
    add(`/affiliates/${r.state}`, r.updated_at);
    add(`/affiliates/${r.state}/${r.slug}`, r.updated_at);
  }

  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const loc = (path: string, lang: 'en' | 'hi') => esc(`${site}${lang === 'hi' ? (path === '/' ? '/hi/' : `/hi${path}`) : path}`);
  const day = (d: string | null) => (d ? `<lastmod>${d.slice(0, 10)}</lastmod>` : '');
  const urls = [...entries].flatMap(([path, updated]) =>
    (['en', 'hi'] as const).map(
      (lang) =>
        `<url><loc>${loc(path, lang)}</loc>${day(updated)}` +
        `<xhtml:link rel="alternate" hreflang="en" href="${loc(path, 'en')}"/>` +
        `<xhtml:link rel="alternate" hreflang="hi" href="${loc(path, 'hi')}"/>` +
        `<xhtml:link rel="alternate" hreflang="x-default" href="${loc(path, 'en')}"/></url>`,
    ),
  );
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
};
