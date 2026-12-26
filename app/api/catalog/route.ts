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
import type { MarketSummary } from '../../../lib/market-archive/summary';

const query = z.object({
  q: z.string().max(200).default(''),
  brand: z.string().max(160).default(''),
  family: z.string().max(160).default(''),
  dial: z.string().max(40).default(''),
  material: z.string().max(40).default(''),
  min: z.coerce.number().min(0).optional(),
  max: z.coerce.number().min(0).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(24).default(24),
  group: z.enum(['0', '1']).default('1'),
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
const idsQuery = z
  .string()
  .max(40_000)
  .transform((ids) => ids.split(','));
const variantsQuery = z.string().transform((id) => id.slice(0, 160));
const popularQuery = z.object({ limit: clamp(12, 1, 24), offset: clamp(0, 0, 5000) });

/**
 * The market price shown on a card: this variant's, or, when it has none yet, the best-covered variant of the same
 * reference (variants share most listings, which name only the base reference).
 */
async function cardMarket(currency: string) {
  const [summaries, rates] = await Promise.all([marketSummaries(), getFx()]);
  const priceOf = (s: MarketSummary | undefined) => (s && s.priceEur !== null ? s : undefined);
  return (m: Model): Model['market'] => {
    const own = priceOf(summaries.get(m.id));
    const summary =
      own ||
      variantsOf(m)
        .map((v) => priceOf(summaries.get(v.id)))
        .filter(Boolean)
        .sort((a, b) => b!.count - a!.count)[0];
    if (!summary) return undefined;
    const converted = convertPrice(summary.priceEur!, 'EUR', currency, rates?.fx ?? null);
    const market =
      converted === null ? { price: summary.priceEur!, currency: 'EUR' } : { price: Math.round(converted), currency };
    return { ...market, count: summary.count };
  };
}

async function withMarket<T extends Model>(items: T[], currency: string) {
  const marketOf = await cardMarket(currency);
  return items.map((m) => {
    const market = marketOf(m);
    return market ? { ...m, market } : m;
  });
}

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const currency = currencyQuery.parse(params.get('currency') ?? undefined);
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
    return Response.json({ items: params.has('currency') ? await withMarket(items, currency) : items });
  }

  // All dial/bracelet variants of a reference, labelled by what differs between them.
  if (params.has('variants')) {
    const model = findCatalogModel(variantsQuery.parse(params.get('variants')));
    if (!model) return Response.json({ error: 'Watch model not found.' }, { status: 404 });
    const variants = variantsOf(model);
    const items = variants.map((v) => ({ ...v, label: variantLabel(v, variants), dial: dialOf(v) }));
    return Response.json(
      { items: await withMarket(items, currency) },
      { headers: { 'Cache-Control': 'public, max-age=300' } },
    );
  }

  // Most tracked: watches with the most priced market observations (asking prices, sales, auction results).
  if (params.get('popular') === '1') {
    const { limit, offset } = popularQuery.parse({ limit: params.get('limit'), offset: params.get('offset') });
    const all = mostTracked(await marketPopularity(), Infinity);
    const items = await withMarket(all.slice(offset, offset + limit), currency);
    return Response.json(
      { items, hasMore: all.length > offset + limit },
      { headers: { 'Cache-Control': 'public, max-age=300' } },
    );
  }

  const input = query.safeParse(Object.fromEntries(params));
  if (!input.success) return Response.json({ error: 'Invalid catalog query.' }, { status: 400 });
  const { group, limit, ...search } = input.data;
  const marketOf = await cardMarket(currency);
  const result = searchCatalog({
    ...search,
    priceOf: (m) => marketOf(m)?.price,
    pageSize: limit,
    popularity: await marketPopularity(),
    group: group === '1',
  });
  return Response.json(
    { ...result, items: await withMarket<SearchItem>(result.items, currency) },
    { headers: { 'Cache-Control': 'public, max-age=0, must-revalidate' } },
  );
}
