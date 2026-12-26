import type { Model } from '../../../market';
import { firstImage } from '../../core/listing';
import { CollectorError } from '../../core/errors';
import { safeFetch } from '../../core/http';
import { baseReference } from '../../matching/reference';
import { dealerStock, type DealerItem } from './dealer';

/** The fields of a Commit Ginza search result that are read; values are checked before use. */
type CommitProduct = {
  available?: unknown;
  handle?: unknown;
  title?: unknown;
  vendor?: unknown;
  price?: unknown;
  image?: unknown;
};

export function parseCommitGinza(body: unknown, model: Model, now = new Date()) {
  const products = (body as { resources?: { results?: { products?: unknown[] } } })?.resources?.results?.products;
  if (!Array.isArray(products))
    throw new CollectorError('layout_changed', 'Commit Ginza did not return its public shop search.');
  const items: DealerItem[] = [];
  for (const raw of products) {
    const p = (raw ?? {}) as CommitProduct;
    if (
      p.available !== true ||
      typeof p.title !== 'string' ||
      typeof p.vendor !== 'string' ||
      typeof p.price !== 'string' ||
      typeof p.handle !== 'string' ||
      !/^[a-z0-9-]+$/i.test(p.handle)
    )
      continue;
    // The search does not name its currency. Yen has no decimals; a price with decimals was converted for the visitor.
    if (!/^\d+$/.test(p.price))
      throw new CollectorError('layout_changed', 'Commit Ginza did not return prices in Japanese yen.');
    items.push({
      title: p.title,
      brand: p.vendor,
      price: Number(p.price),
      url: `https://commit-watch.co.jp/en/products/${p.handle}`,
      image: firstImage(p.image),
    });
  }
  return dealerStock(items, model, { sourceId: 'commitginza', country: 'JP', currency: 'JPY' }, now);
}

export const commitginza = {
  id: 'commitginza',
  name: 'Commit Ginza',
  searchUrl: (m: Model) =>
    `https://commit-watch.co.jp/en/search?${new URLSearchParams({ q: baseReference(m.reference), type: 'product' })}`,
  run: async (model: Model, fetcher: typeof fetch, now: Date) => {
    // Only the shop's English pages support this search.
    const url = `https://commit-watch.co.jp/en/search/suggest.json?${new URLSearchParams({
      q: baseReference(model.reference),
      'resources[type]': 'product',
      'resources[limit]': '10',
      'resources[options][unavailable_products]': 'hide',
    })}`;
    const headers = { 'User-Agent': 'DuckWatch/1.0 (watch price tracker)' };
    return parseCommitGinza(JSON.parse(await safeFetch(url, { headers }, fetcher)), model, now);
  },
};
