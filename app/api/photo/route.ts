import { waitUntil } from 'cloudflare:workers';
import { z } from 'zod';
import { watchPhotos } from '../../../lib/market';
import { ROLEX_PHOTOS } from '../../../lib/rolex-photos';
import { readBytes } from '../../../lib/server/request';
import { shrinkPhoto } from '../../../lib/server/shrink-photo';

// Smaller, same-origin copies of catalog watch photos, so pages load fast and can cut the watch out of its white background on a canvas
// (the image hosts send no CORS headers). Allowing whole hosts would not do: anyone can upload pictures to eBay or
// Shopify, and this route would show them under our domain.
const CATALOG_PHOTOS = 'https://cdn.watchbase.com/watch/';
const PICKED_PHOTOS = new Set(Object.values(watchPhotos).map((p) => new URL(p.url).href));
const isWatchPhoto = (url: URL) =>
  PICKED_PHOTOS.has(url.href) ||
  ([CATALOG_PHOTOS, ROLEX_PHOTOS].some((start) => url.href.startsWith(start)) && !url.search);
const MAX_BYTES = 3_000_000;
const photoUrl = z
  .string()
  .max(2000)
  .transform((v, ctx) => {
    try {
      return new URL(v);
    } catch {
      ctx.addIssue({ code: 'custom', message: 'Invalid URL' });
      return z.NEVER;
    }
  });

export async function GET(req: Request) {
  const input = photoUrl.safeParse(new URL(req.url).searchParams.get('url'));
  if (!input.success) return new Response('Invalid photo URL', { status: 400 });
  const src = input.data;
  if (!isWatchPhoto(src)) return new Response('Not a catalog photo', { status: 400 });
  // Only the photo's address counts, or anything added to the request would convert the same photo again.
  src.hash = '';
  const key = new URL('/api/photo', req.url);
  key.searchParams.set('url', src.href);
  const cache = await caches.open('photos');
  const cached = await cache.match(key.href);
  if (cached) return cached;
  const upstream = await fetch(src.href, {
    redirect: 'manual',
    signal: AbortSignal.timeout(10_000),
    headers: { 'User-Agent': 'DuckWatch/1.0 (watch price tracker)' },
  }).catch(() => null);
  const type = upstream?.headers.get('content-type') || '';
  if (!upstream?.ok || !/^image\/(jpeg|png|webp)$/.test(type.split(';')[0]))
    return new Response('Photo unavailable', { status: 502 });
  const body = await readBytes(upstream, MAX_BYTES).catch(() => null);
  if (!body) return new Response('Photo unavailable', { status: 502 });
  // WebP comes from hosts that were asked for the right size, so it needs no conversion.
  const small = type.startsWith('image/webp') ? body : await shrinkPhoto(body);
  const response = new Response(small ?? body, {
    headers: {
      'Content-Type': small ? 'image/webp' : type,
      // An original is only a stand-in, so it is asked for again sooner.
      'Cache-Control': small ? 'public, max-age=604800, immutable' : 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  });
  // Each photo is then converted once per Cloudflare location, not once per visitor.
  if (small) waitUntil(cache.put(key.href, response.clone()));
  return response;
}
