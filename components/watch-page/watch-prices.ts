import { exactMatch } from '../../lib/collectors/matching/classify';
import { expectedDial, namesDial } from '../../lib/collectors/matching/dial';
import { baseReference } from '../../lib/collectors/matching/reference';
import { classifyIdentity } from '../../lib/collectors/matching/structured';
import { convertPrice, countries, inRegion, inRegions, money, type Fx, type Model } from '../../lib/market';
import { listingKind } from '../../lib/market-archive/listings';
import { cheapest, computeMetrics, dedupeCrossPosts, median, withoutOutliers } from '../../lib/metrics';
import { periodStart } from '../state/dates';
import type { Prefs } from '../state/prefs';
import type { LiveListing, LiveResult } from '../state/types';
import { classifieds, offerCountry, sourceName } from './listings';
import type { ChartPoint } from './price-scatter';
import type { VariantPrices } from './variant-picker';

type Input = {
  model: Model;
  variants: Model[];
  live: LiveResult | null;
  /** Similar listings of other models, once they are asked for. */
  others: LiveListing[] | null;
  prefs: Prefs;
  fx: Fx | null | undefined;
};

export type WatchPrices = ReturnType<typeof readPrices>;

/** One offer per website, its cheapest: eBay can have many dealer listings, and still counts once. */
function perSite(offers: LiveListing[]) {
  const best = new Map<string, LiveListing>();
  for (const l of offers) if (!best.has(l.sourceId) || l.price < best.get(l.sourceId)!.price) best.set(l.sourceId, l);
  return [...best.values()].sort((a, b) => a.price - b.price);
}

export const medianOffer = (offers: LiveListing[]) => median(offers.map((l) => l.price));

/** Everything the page says about prices, worked out from the listings that were found and what the visitor chose. */
export function readPrices({ model, variants, live, others, prefs, fx }: Input) {
  // ---- One currency: the rest is converted with ECB reference rates and marked as converted ----
  const inCurrency = (l: LiveListing): LiveListing[] => {
    if (l.currency === prefs.currency) return [l];
    const price = convertPrice(l.price, l.currency, prefs.currency, fx ?? null);
    if (price === null) return [];
    return [{ ...l, price, currency: prefs.currency, originalPrice: l.price, originalCurrency: l.currency }];
  };
  const listings = [...(live?.listings || []), ...(others || [])]
    .flatMap(inCurrency)
    .map((l) => (l.originalCurrency ? { ...l, price: Math.round(l.price) } : l));

  // ---- Which listings are for this watch ----
  // All dials: every listing naming the base reference, whatever its dial (other-dial listings are archived as
  // "similar" for the open variant). One dial: the complete variant reference, or the base reference plus this dial's
  // color; variants the catalog gives no single dial color keep "dial not stated" listings.
  const base = baseReference(model.reference);
  const hasVariants = variants.length > 1;
  const allDials = hasVariants && prefs.dialScope !== 'dial';
  const dialKnown = expectedDial(model.name).size === 1;
  const namesBase = (l: LiveListing) => exactMatch(l.title, { brand: model.brand, reference: base }, l.matchDetails);
  const countsForAll = (l: LiveListing) => {
    if (!l.identity) return l.match !== 'similar' || namesBase(l);
    const anyDial = { ...model, reference: base, name: model.name.split('/')[0] };
    const match = classifyIdentity(l.title, anyDial, l.identity, l.matchDetails);
    return match === 'exact' || match === 'reference';
  };
  const countsForDial = (l: LiveListing) =>
    l.match === 'exact' ||
    (l.match === 'reference' &&
      (!hasVariants || !dialKnown || namesDial(`${l.title} ${l.matchDetails || ''}`, model.name)));
  const counts = allDials ? countsForAll : countsForDial;
  // Listings counted only because of the scope are shown as same-reference listings.
  const exact = listings.filter(counts).map((l) => (l.match === 'similar' ? { ...l, match: 'reference' as const } : l));
  const similar = listings.filter((l) => !counts(l));

  const inScope = (l: LiveListing) => l.currency === prefs.currency && inRegions(l.country, prefs.regions);
  const inPeriod = (date: string) => prefs.period === '36500' || date >= periodStart(prefs.period);
  const observedInPeriod = (l: LiveListing) => inScope(l) && l.observedAt >= periodStart(prefs.period);
  const exactIn = exact.filter(observedInPeriod);

  // ---- Market price: asking and sold prices ----
  /** The prices a median is taken from; with 3 or more complete-variant prices, only those count. */
  const pricePool = (from: LiveListing[], isVariant: (l: LiveListing) => boolean) => {
    const candidates = dedupeCrossPosts(
      from
        .map((l) => ({
          ...l,
          // Active marketplace listings count as current; forum posts count on their post date.
          date: l.status === 'asking' && classifieds.has(l.sourceId) ? l.observedAt : l.listedAt || l.observedAt,
        }))
        .filter((l) => inScope(l) && inPeriod(l.date)),
    );
    const variant = candidates.filter(isVariant);
    return withoutOutliers(variant.length >= 3 ? variant : candidates, (l) => l.price);
  };
  const { kept: pool, dropped: outliers } = pricePool(exact, (l) => !allDials && l.match === 'exact');
  const { change1y, medianDaysListed } = computeMetrics(
    exact.filter(inScope).map((l) => ({
      date: l.listedAt || l.observedAt,
      price: l.price,
      active: !l.archived && l.status === 'asking' && classifieds.has(l.sourceId),
      listedAt: l.listedAt,
    })),
  );

  // ---- Charts ----
  // They hide the same far-off prices the market price excludes, so one deposit or typo cannot flatten the scale.
  const kept = pool.map((l) => l.price);
  const plausible = (price: number) =>
    !outliers.length || !kept.length || (price >= Math.min(...kept) && price <= Math.max(...kept));
  const history = [
    ...exactIn.map((l) => ({ date: l.listedAt || l.observedAt, price: l.price })),
    // Earlier asking prices of a listing, on the last day each was seen, at the listing's conversion rate.
    ...exactIn.flatMap((l) =>
      (l.priceChanges || []).map((c) => ({
        date: c.date,
        price: l.originalPrice ? Math.round((c.price * l.price) / l.originalPrice) : c.price,
      })),
    ),
  ].filter((p) => inPeriod(p.date) && plausible(p.price));
  /** Every date is passed on, so the graph can zoom out past the chosen time range. */
  const chartPoints = (withSimilar: boolean): ChartPoint[] =>
    [...exact, ...(withSimilar ? similar : [])]
      .filter((l) => inScope(l) && plausible(l.price))
      .map((l) => ({
        id: `live-${l.url}`,
        date: l.listedAt || l.observedAt,
        undated: !l.listedAt && !l.archived,
        price: l.price,
        kind: listingKind(l),
        title: l.title + (l.originalCurrency ? ` (converted from ${money(l.originalPrice!, l.originalCurrency)})` : ''),
        url: l.url,
        source: sourceName(l.sourceId),
        country: countries[l.country] || l.country,
      }));

  // ---- Store price: new watches at shops ----
  const offers = (live?.retailOffers || []).flatMap(inCurrency).sort((a, b) => a.price - b.price);
  const offersIn = (region: string) =>
    offers.filter((l) => counts(l) && (region === 'Global' || inRegion(offerCountry(l), region)));
  /** The offers of a region by website. One with nothing in stock any more keeps its last seen offer, apart in `gone`. */
  const sitesIn = (region: string) => {
    const found = offersIn(region);
    const current = perSite(found.filter((l) => !l.archived));
    return {
      current,
      gone: perSite(found.filter((l) => l.archived && !current.some((c) => c.sourceId === l.sourceId))),
    };
  };

  // ---- Per variant ----
  /** It names the variant's full reference, or its dial's colour (a shop's own dial field counts too). */
  const isOf = (v: Model, l: LiveListing) =>
    exactMatch(l.title, v, l.matchDetails) ||
    namesDial(`${l.title} ${l.matchDetails || ''}${l.identity?.dial ? ` ${l.identity.dial} dial` : ''}`, v.name);
  const variantPrices = (v: Model | 'all'): VariantPrices => {
    const { kept: used } =
      v === 'all'
        ? pricePool(listings.filter(countsForAll), () => false)
        : pricePool(
            listings.filter((l) => namesBase(l) && isOf(v, l)),
            (l) => exactMatch(l.title, v, l.matchDetails),
          );
    const shops = perSite(offers.filter((l) => !l.archived && (v === 'all' ? countsForAll(l) : isOf(v, l))));
    return { used: median(used.map((l) => l.price)), fresh: medianOffer(shops) };
  };

  // ---- Listings left out because their currency has no exchange rate ----
  const unpriced = (live?.listings || [])
    .filter((l) => l.match === 'exact' && !listings.some((x) => x.url === l.url))
    .map((l) => l.currency);
  const often = (currency: string) => unpriced.filter((x) => x === currency).length;

  return {
    hasVariants,
    allDials,
    /** The catalog names one dial colour for this variant, so a listing can say it has another. */
    dialKnown,
    exactIn,
    similarIn: similar.filter(observedInPeriod),
    convertedCount: listings.filter((l) => l.originalCurrency && l.match !== 'similar').length,
    marketPrice: median(kept),
    count: pool.length,
    ...cheapest(pool),
    change1y,
    medianDaysListed,
    history,
    chartPoints,
    offersIn,
    sitesIn,
    /** By variant, and for 'all'. Many prices to work out, so only once the list is opened. */
    perVariant: () =>
      Object.fromEntries(
        (['all', ...variants] as const).map((v): [string, VariantPrices] => [v === 'all' ? v : v.id, variantPrices(v)]),
      ),
    otherCurrency: { count: unpriced.length, top: unpriced.toSorted((a, b) => often(b) - often(a))[0] },
  };
}
