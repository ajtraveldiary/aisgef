import type { APIRoute } from 'astro';
import { getPublicationForEdit, replaceCover } from '../../../../lib/admin-publications';

/** Receives a cover image made in the browser (from page 1 of the PDF, or the admin's own picture). */
export const POST: APIRoute = async ({ params, request, locals }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  const pub = await getPublicationForEdit(params.slug ?? '');
  if (!pub) return json({ error: 'This publication no longer exists.' }, 404);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: 'The upload was interrupted. Try again.' }, 400);
  }
  const result = await replaceCover(pub, form, locals.admin!.email);
  return result.ok ? json(result.body) : json({ error: result.error }, result.status);
};
