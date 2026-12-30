import { EXHIBITS, exhibitRoute } from '../../components/museum/exhibits';
import { routeUrl } from '../../components/state/route';
import { siteUrl } from '../../lib/server/site-url';

/** The main pages and the popular watches, which are collected every day. Search engines find the rest by links. */
export async function GET() {
  const base = await siteUrl();
  // Loaded on demand, so the 15 MB catalog does not slow the first visit to other pages.
  const { popularModels } = await import('../../lib/market-archive/refresh-plan');
  const watches = popularModels(new Set()).map((m) => `/watch/${encodeURIComponent(m.id)}`);
  const urls = ['/', '/?view=brands', '/museum', ...EXHIBITS.map((e) => routeUrl(exhibitRoute(e))), ...watches].map(
    (path) => `<url><loc>${new URL(path, base)}</loc></url>`,
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
}
