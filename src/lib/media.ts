import { env } from 'cloudflare:workers';

/**
 * Uploaded files live in the R2 bucket (binding MEDIA) and are served by src/pages/media/[...key].ts.
 * Keys are random, so a file never changes once stored and can be cached for a year.
 */

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const IMAGE_TYPES = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
} as const;

type ImageExt = keyof typeof IMAGE_TYPES;

export type MediaFolder = 'news' | 'gallery' | 'publications' | 'people' | 'orgs' | 'campaign';

/** Keys this site creates: <folder>/<uuid>.<ext>. Anything else is never served. */
export const MEDIA_KEY =
  /^(?:(?:news|gallery|publications|people|orgs|campaign)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp|avif)|publications\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf)$/;

/** Publications can be large; Cloudflare refuses request bodies over 100 MB. */
export const MAX_PDF_BYTES = 95 * 1024 * 1024;

export function mediaUrl(key: string): string {
  return `/media/${key}`;
}

/** Work out the image type from the file's first bytes; the browser's claimed type is not trusted. */
function sniffImage(bytes: Uint8Array): ImageExt | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG') return 'png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  if (ascii(4, 8) === 'ftyp' && ['avif', 'avis'].includes(ascii(8, 12))) return 'avif';
  return null;
}

export type UploadResult = { ok: true; key: string } | { ok: false; error: string };

/** Check an uploaded image and store it in R2 under the given folder. */
export async function storeImage(file: File, folder: MediaFolder): Promise<UploadResult> {
  if (file.size === 0) return { ok: false, error: 'The chosen file is empty.' };
  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, error: 'The image is larger than 10 MB. Choose a smaller photo.' };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = sniffImage(bytes.subarray(0, 16));
  if (!ext) return { ok: false, error: 'Choose a JPEG, PNG, WebP or AVIF photo.' };

  const key = `${folder}/${crypto.randomUUID()}.${ext}`;
  await env.MEDIA.put(key, bytes, {
    httpMetadata: { contentType: IMAGE_TYPES[ext], cacheControl: 'public, max-age=31536000, immutable' },
  });
  return { ok: true, key };
}

/** Delete a stored file. Missing files and empty keys are ignored. */
export async function deleteMedia(key: string): Promise<void> {
  if (key && MEDIA_KEY.test(key)) await env.MEDIA.delete(key);
}

/** Delete many stored files at once (R2 accepts up to 1000 keys per call). */
export async function deleteMediaMany(keys: string[]): Promise<void> {
  const valid = [...new Set(keys.filter((k) => k && MEDIA_KEY.test(k)))];
  for (let i = 0; i < valid.length; i += 1000) await env.MEDIA.delete(valid.slice(i, i + 1000));
}

export type PdfUploadResult = { ok: true; key: string; bytes: number } | { ok: false; status: number; error: string };

/**
 * Stream a PDF from the request body straight into R2 (it is never held in memory whole),
 * then check its first bytes and remove it again if it isn't a PDF.
 */
export async function storePdf(request: Request): Promise<PdfUploadResult> {
  const length = Number(request.headers.get('content-length') ?? '');
  if (!Number.isSafeInteger(length) || length <= 0 || !request.body) {
    return { ok: false, status: 411, error: 'No file was received. Try again.' };
  }
  if (length > MAX_PDF_BYTES) {
    return { ok: false, status: 413, error: 'The PDF is larger than 95 MB. Make it smaller (for example with "Reduce file size" or "Optimise PDF") and try again.' };
  }

  const key = `publications/${crypto.randomUUID()}.pdf`;
  try {
    // R2 needs to know the length of a streamed upload up front.
    const fixed = new FixedLengthStream(length);
    const piping = request.body.pipeTo(fixed.writable);
    await Promise.all([
      env.MEDIA.put(key, fixed.readable, {
        httpMetadata: { contentType: 'application/pdf', cacheControl: 'public, max-age=31536000, immutable' },
      }),
      piping,
    ]);
  } catch {
    await env.MEDIA.delete(key).catch(() => {});
    return { ok: false, status: 400, error: 'The upload was interrupted. Try again.' };
  }
  const head = await env.MEDIA.get(key, { range: { offset: 0, length: 1024 } });
  const start = head ? new TextDecoder().decode(await head.arrayBuffer()) : '';
  if (!start.includes('%PDF-')) {
    await env.MEDIA.delete(key);
    return { ok: false, status: 415, error: 'This file isn’t a PDF. Choose a PDF file.' };
  }
  return { ok: true, key, bytes: length };
}
