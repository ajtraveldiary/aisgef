import type { APIRoute } from 'astro';
import { getAlbumForEdit, addPhoto } from '../../../../lib/admin-gallery';
import { mediaUrl } from '../../../../lib/media';

/**
 * Receives one photo at a time from the album page's uploader (behind the admin login, like all of /admin).
 * The browser has already shrunk it; the server checks the file's bytes before storing it.
 */
export const POST: APIRoute = async ({ params, request, locals }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  const album = await getAlbumForEdit(params.slug ?? '');
  if (!album) return json({ error: 'This album no longer exists.' }, 404);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: 'The upload was interrupted. Try again.' }, 400);
  }

  const result = await addPhoto(album, form, locals.admin!.email);
  if (!result.ok) return json({ error: result.error }, result.status);
  const { photo } = result;
  return json({ id: photo.id, thumb: mediaUrl(photo.thumb_key), width: photo.width, height: photo.height });
};
