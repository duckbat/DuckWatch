import { env } from 'cloudflare:workers';

/** Enough for the largest place a photo is shown, on a sharp screen. */
const MAX_SIDE = 1200;

/**
 * The photo as WebP, about a fifth of the size of the original PNG. Null when Cloudflare Images is missing, fails or
 * has used up its free monthly conversions, so the caller can send the original instead.
 */
export async function shrinkPhoto(photo: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!env.IMAGES) return null;
  try {
    const small = await env.IMAGES.input(new Blob([photo]).stream())
      .transform({ width: MAX_SIDE, height: MAX_SIDE, fit: 'scale-down' })
      .output({ format: 'image/webp', quality: 82 });
    return new Uint8Array(await small.response().arrayBuffer());
  } catch (e) {
    console.warn(JSON.stringify({ event: 'photo-not-shrunk', message: e instanceof Error ? e.message : String(e) }));
    return null;
  }
}
