import type { APIRoute } from 'astro';
import { getPublicationForEdit, replacePdf } from '../../../../lib/admin-publications';

/**
 * Receives the PDF as the raw request body (behind the admin login, like all of /admin) and streams
 * it into R2, so large files never have to fit in the Worker's memory.
 */
export const PUT: APIRoute = async ({ params, request, locals }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  const pub = await getPublicationForEdit(params.slug ?? '');
  if (!pub) return json({ error: 'This publication no longer exists.' }, 404);

  const result = await replacePdf(pub, request, locals.admin!.email);
  return result.ok ? json(result.body) : json({ error: result.error }, result.status);
};
