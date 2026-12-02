import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

// Confirms the Worker can reach the D1 database and the R2 bucket.
export const GET: APIRoute = async () => {
  const result: Record<string, string> = {};

  try {
    const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'site_name'").first<{ value: string }>();
    result.d1 = row ? `ok (${row.value})` : 'ok (no settings row — run migrations)';
  } catch (err) {
    result.d1 = `error: ${(err as Error).message}`;
  }

  try {
    await env.MEDIA.list({ limit: 1 });
    result.r2 = 'ok';
  } catch (err) {
    result.r2 = `error: ${(err as Error).message}`;
  }

  return Response.json(result, { headers: { 'cache-control': 'no-store' } });
};
