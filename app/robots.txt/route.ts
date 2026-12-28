import { siteUrl } from '../../lib/server/site-url';

// Prices are collected when asked for: a crawler would use up the collections that visitors share.
// A plain route, because with a robots.ts or sitemap.ts file vinext 1.0.0 builds a Worker that does not start.
export async function GET() {
  const sitemap = new URL('/sitemap.xml', await siteUrl());
  return new Response(`User-agent: *\nAllow: /\nDisallow: /api/market/\n\nSitemap: ${sitemap}\n`);
}
