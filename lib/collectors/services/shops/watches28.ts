import type { Model } from '../../../market';
import { CollectorError } from '../../core/errors';
import { safeFetch } from '../../core/http';
import { baseReference, compact } from '../../matching/reference';
import { dealerStock, type DealerItem } from './dealer';

/** The fields of a 28watches search result that are read; values are checked before use. */
type Watches28Document = {
  title?: unknown;
  url?: unknown;
  price?: unknown;
  currency?: unknown;
  inStock?: unknown;
  image?: { name?: unknown };
};

const changed = () => new CollectorError('layout_changed', '28watches did not return its public shop search.');

/** The search page embeds its results as JSON; the last list is the products tab, earlier ones are a mixed preview. */
function embeddedResults(html: string): unknown[] {
  const key = '"documents":',
    start = html.lastIndexOf(key),
    end = html.indexOf(',"facets"', start);
  if (start < 0 || end < 0) throw changed();
  try {
    return JSON.parse(html.slice(start + key.length, end));
  } catch {
    throw changed();
  }
}

export function parseWatches28(html: string, model: Model, now = new Date()) {
  const items: DealerItem[] = [];
  for (const raw of embeddedResults(html)) {
    const p = (raw ?? {}) as Watches28Document;
    // Watches in stock name the branch that has them. "126300-0013-New" entries are a price list, not a watch for sale.
    if (
      p.inStock !== true ||
      p.currency !== 'HKD' ||
      typeof p.title !== 'string' ||
      !/ branch?\s*$/i.test(p.title) ||
      !compact(p.title).includes(compact(model.brand)) ||
      typeof p.price !== 'string' ||
      typeof p.url !== 'string' ||
      !p.url.startsWith('https://en.28watches.com/product-page/')
    )
      continue;
    const image = p.image?.name;
    items.push({
      title: p.title.replace(/\s+/g, ' ').trim(),
      brand: model.brand,
      price: Number(p.price.replace(/^HK\$|,/g, '')),
      url: p.url,
      image:
        typeof image === 'string' && /^[\w~.-]+$/.test(image)
          ? `https://static.wixstatic.com/media/${image}/v1/fit/w_600,h_600,q_80/file.jpg`
          : undefined,
    });
  }
  return dealerStock(items, model, { sourceId: 'watches28', country: 'HK', currency: 'HKD' }, now);
}

// "branch" ranks the watches in stock above the price list, which otherwise fills the 12 results of a page.
const searchUrl = (m: Model) =>
  `https://en.28watches.com/search?${new URLSearchParams({ q: `${baseReference(m.reference)} branch` })}`;

export const watches28 = {
  id: 'watches28',
  name: '28 Watches',
  searchUrl,
  run: async (model: Model, fetcher: typeof fetch, now: Date) => {
    const headers = { 'User-Agent': 'DuckWatch/1.0 (watch price tracker)' };
    return parseWatches28(await safeFetch(searchUrl(model), { headers }, fetcher), model, now);
  },
};
