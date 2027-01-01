import { z } from 'zod';
import {
  brandCounts,
  dialOf,
  findCatalogModel,
  modelLines,
  mostTracked,
  searchCatalog,
  variantLabel,
  variantsOf,
  type SearchItem,
} from '../../../lib/catalog';
import { getFx } from '../../../lib/fx';
import { convertPrice, currencies, type Model } from '../../../lib/market';
import { marketPopularity, marketSummaries } from '../../../lib/market-archive/popularity';
import { regionalPrice } from '../../../lib/market-archive/summary';

/** One value, or several with | between them; no brand or model line has one in its name. */
const choice = (max: number) =>
  z
    .string()
    .max(max)
    .default('')
    .transform((values) => values.split('|').filter(Boolean));
const query = z.object({
  q: z.string().max(200).default(''),
  brand: choice(4000),
  family: choice(4000),
  size: choice(100),
  dial: choice(400),
  material: choice(400),
  min: z.coerce.number().min(0).optional(),
  max: z.coerce.number().min(0).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(24).default(24),
  group: z.enum(['0', '1']).default('1'),
  counts: z.enum(['0', '1']).default('0'),
});
const clamp = (fallback: number, min: number, max: number) =>
  z.coerce
    .number()
    .catch(fallback)
    .transform((n) => Math.min(Math.max(Math.floor(n) || fallback, min), max));
const currencyQuery = z
  .string()
  .max(8)
  .optional()
  .catch(undefined)
  .transform((c) => currencies.find((x) => x === c) || 'EUR');
/** Regions and country codes, comma-separated; none means the whole world. */
const regionsQuery = z
  .string()
  .max(100)
  .catch('')
  .transform((r) => r.split(',').filter((x) => /^[A-Za-z]{2,6}$/.test(x)));
const idsQuery = z
  .string()
  .max(40_000)
  .transform((ids) => ids.split(','));
const variantsQuery = z.string().transform((id) => id.slice(0, 160));
const popularQuery = z.object({ limit: clamp(12, 1, 24), offset: clamp(0, 0, 5000) });

/** Which prices the cards show: the visitor's currency and seller regions. */
type Scope = { currency: string; regions: string[] };

/**
 * The market price shown on a card: this variant's, or, when it has none yet, the best-covered variant of the same
 * reference (variants share most listings, which name only the base reference).
 */
async function cardMarket({ currency, regions }: Scope) {
  const [summaries, rates] = await Promise.all([marketSummaries(), getFx()]);
  const prices = new Map<string, { priceEur: number; count: number }>();
  for (const [id, { priceEur, count, countryPrices }] of summaries) {
    const price = regions.length ? regionalPrice(countryPrices, regions) : priceEur !== null && { priceEur, count };
    if (price) prices.set(id, price);
  }
  return (m: Model): Model['market'] => {
    const summary =
      prices.get(m.id) ||
      variantsOf(m)
        .flatMap((v) => prices.get(v.id) || [])
        .sort((a, b) => b.count - a.count)[0];
    if (!summary) return undefined;
    const converted = convertPrice(summary.priceEur, 'EUR', currency, rates?.fx ?? null);
    const market =
      converted === null ? { price: summary.priceEur, currency: 'EUR' } : { price: Math.round(converted), currency };
    return { ...market, count: summary.count };
  };
}

async function withMarket<T extends Model>(items: T[], scope: Scope) {
  const marketOf = await cardMarket(scope);
  return items.map((m) => {
    const market = marketOf(m);
    return market ? { ...m, market } : m;
  });
}

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const scope: Scope = {
    currency: currencyQuery.parse(params.get('currency') ?? undefined),
    regions: regionsQuery.parse(params.get('regions') ?? ''),
  };
  if (params.get('facets') === 'brands')
    return Response.json({ brands: brandCounts }, { headers: { 'Cache-Control': 'public, max-age=3600' } });

  if (params.get('facets') === 'models')
    return Response.json(
      { models: modelLines(params.get('brand') || '', await marketPopularity()) },
      { headers: { 'Cache-Control': 'public, max-age=300' } },
    );

  if (params.has('ids')) {
    const parsed = idsQuery.safeParse(params.get('ids'));
    if (!parsed.success) return Response.json({ error: 'Invalid model IDs.' }, { status: 400 });
    const ids = parsed.data;
    if (ids.length > 200) return Response.json({ error: 'Request at most 200 model IDs.' }, { status: 400 });
    const items = ids.map(findCatalogModel).filter((m): m is NonNullable<typeof m> => Boolean(m));
    // With a currency, cards (recently viewed) also get their market price.
    return Response.json({ items: params.has('currency') ? await withMarket(items, scope) : items });
  }

  // All dial/bracelet variants of a reference, labelled by what differs between them.
  if (params.has('variants')) {
    const model = findCatalogModel(variantsQuery.parse(params.get('variants')));
    if (!model) return Response.json({ error: 'Watch model not found.' }, { status: 404 });
    const variants = variantsOf(model);
    const items = variants.map((v) => ({ ...v, label: variantLabel(v, variants), dial: dialOf(v) }));
    return Response.json(
      { items: await withMarket(items, scope) },
      { headers: { 'Cache-Control': 'public, max-age=300' } },
    );
  }

  // Most tracked: watches with the most priced market observations (asking prices, sales, auction results).
  if (params.get('popular') === '1') {
    const { limit, offset } = popularQuery.parse({ limit: params.get('limit'), offset: params.get('offset') });
    const all = mostTracked(await marketPopularity(), Infinity);
    const items = await withMarket(all.slice(offset, offset + limit), scope);
    return Response.json(
      { items, hasMore: all.length > offset + limit },
      { headers: { 'Cache-Control': 'public, max-age=300' } },
    );
  }

  const input = query.safeParse(Object.fromEntries(params));
  if (!input.success) return Response.json({ error: 'Invalid catalog query.' }, { status: 400 });
  const { group, counts, limit, ...search } = input.data;
  const marketOf = await cardMarket(scope);
  const result = searchCatalog({
    ...search,
    priceOf: (m) => marketOf(m)?.price,
    pageSize: limit,
    popularity: await marketPopularity(),
    group: group === '1',
    counts: counts === '1',
  });
  return Response.json(
    { ...result, items: await withMarket<SearchItem>(result.items, scope) },
    { headers: { 'Cache-Control': 'public, max-age=0, must-revalidate' } },
  );
}
