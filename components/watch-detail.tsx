'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, ChevronDown, ChevronRight, Globe2 } from 'lucide-react';
import { convertPrice, countries, defaultSources, inRegion, inRegions, money, type Model } from '../lib/market';
import { baseReference } from '../lib/collectors/matching/reference';
import { exactMatch } from '../lib/collectors/matching/classify';
import { classifyIdentity } from '../lib/collectors/matching/structured';
import { expectedDial, namesDial } from '../lib/collectors/matching/dial';
import { listingKind } from '../lib/market-archive/listings';
import PriceHistory from './price-history';
import PriceScatter, { type ChartPoint } from './price-scatter';
import { cheapest, computeMetrics, dedupeCrossPosts, median, withoutOutliers } from '../lib/metrics';
import ModelSpecs from './model-specs';
import ErrorView from './error-view';
import InfoTip from './info-tip';
import LoadFailed from './load-failed';
import { Modal } from './overlay';
import { fetchModels, RememberPrice } from './price-cache';
import { FavoriteButton } from './favorites';
import BalanceSpring, { fetchLoaders } from './balance-spring';
import { PAINT_MS } from './dial-dab';
import WatchPhoto, { photosLoaded } from './watch-photo';
import { CheckOption, Dropdown } from './filter-menu';
import { Tabs } from './tabs';
import { ScrollRow, WatchCard } from './home-view';
import ListingTable, {
  chosenListings,
  everyListing,
  filtersOn,
  ListingFilter,
  type ListingChoice,
} from './listing-table';
import { paper, PriceLabel } from './museum-label';
import { copyOf, peelOff } from './peel';
import VariantPicker, { type VariantPrices } from './variant-picker';
import { Canvas } from './watch-canvas';
import {
  ALL_WORLD,
  fmtDate,
  periodStart,
  priceScope,
  periods,
  regionNames,
  regions,
  today,
  toggleRegion,
  type LiveListing,
  type LiveResult,
  type LoadState,
  type Prefs,
  type Route,
  type SourceStatus,
} from './shared';
import { SourcesLine, type SourceLine } from './source-list';
import { cn, ui } from './ui';

// A plaster molding on the wall. Its picture is only light and shadow, so it has the color of the page. It reaches 8 px
// over the edge for its shadow, and its corners are longer than its rails are wide.
const molding =
  'border-[26px] border-transparent [border-image:url(/frames/molding.avif)_307/72.6px/8px_stretch] max-[760px]:border-[16px] max-[760px]:[border-image-width:44.7px] max-[760px]:[border-image-outset:4.9px]';
const priceSkeleton = cn(ui.skeletonLine, 'h-8 w-[150px] rounded-lg');
const updating = 'animate-soft-pulse motion-reduce:animate-none';
const periodWords: Record<string, string> = {
  30: 'past month',
  90: 'past 3 months',
  180: 'past 6 months',
  365: 'past year',
  36500: 'all time',
};
/** What the page showed when another variant was chosen: nothing jumps while that one loads. */
type Before = {
  to: string;
  photo: boolean;
  heights: { labels?: number; graph?: number; listings?: number };
  prices: Record<string, VariantPrices> | null;
};
/** For a loader that stays long enough not to flash. */
const atOnce = '[animation-delay:0ms]';
/** The second label comes off a little later. */
const NEXT_LABEL_MS = 160;

type Props = {
  modelId: string;
  model: Model | undefined;
  prefs: Prefs;
  onPrefs: (p: Prefs) => void;
  /** stay: keep the place on the page instead of going to the top. */
  onNavigate: (r: Route, stay?: boolean) => void;
  onBack: () => void;
  onModels: (ms: Model[]) => void;
  /** Exchange rates: undefined while they load, null when there are none. */
  fx: import('../lib/market').Fx | null | undefined;
};

const sourceName = (id: string) => defaultSources.find((s) => s.id === id)?.name || id;
const noAnswer = { blocked: 'Blocked', credentials_required: 'Not connected', error: 'Did not answer' };
/** How many listings a source had for this watch. The link opens its search for the watch, if it has one. */
const sourceLine = ({ id, name, status, count, message, searchUrl }: SourceStatus): SourceLine => {
  const known = defaultSources.find((s) => s.id === id);
  return {
    id,
    name,
    detail: status === 'ok' ? String(count) : noAnswer[status],
    url: searchUrl || known?.url || '',
    title: [known?.country && countries[known.country], message].filter(Boolean).join('. '),
  };
};

function ago(iso: string) {
  const m = Math.round((Date.now() - +new Date(iso)) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
}

export default function WatchDetail({ modelId, model, prefs, onPrefs, onNavigate, onBack, onModels, fx }: Props) {
  const [received, setReceived] = useState<LiveResult | null>(null);
  const [pricesState, setPricesState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [liveError, setLiveError] = useState('');
  const [lookup, setLookup] = useState<LoadState | 'missing'>('loading');
  const [showSimilar, setShowSimilar] = useState(false);
  // Other models stored for this watch are not in the first load; they arrive when "Show similar" is opened.
  const [otherSimilar, setOtherSimilar] = useState<{ modelId: string; listings: LiveListing[] } | null>(null);
  const [related, setRelated] = useState<Model[]>([]);
  const [listingChoice, setListingChoice] = useState(everyListing);
  const [specsOpen, setSpecsOpen] = useState(false);
  /** The list of variants. null: not opened yet. */
  const [listOpen, setListOpen] = useState<boolean | null>(null);
  const [limitsIn, setLimitsIn] = useState(prefs.currency);
  if (limitsIn !== prefs.currency) {
    // Price limits are amounts in the old currency.
    setLimitsIn(prefs.currency);
    setListingChoice({ places: listingChoice.places });
  }
  const [variants, setVariants] = useState<Model[]>([]);
  const [variantsState, setVariantsState] = useState<LoadState>('loading');
  const [shownId, setShownId] = useState(modelId);
  if (shownId !== modelId) {
    // Another variant on the same page: only what is the same for all of them stays.
    setShownId(modelId);
    setReceived(null);
    setPricesState('loading');
    setLiveError('');
    setLookup('loading');
    setListingChoice(everyListing);
  }
  const [chosenBefore, setBefore] = useState<Before | null>(null);
  const before = chosenBefore?.to === modelId ? chosenBefore : null;
  /** While the brush marks the chosen variant, loaders show even if its prices are quicker, so all changes together. */
  const [painting, setPainting] = useState<Before | null>(null);
  useEffect(() => {
    if (!painting) return;
    const done = setTimeout(() => setPainting(null), PAINT_MS);
    return () => clearTimeout(done);
  }, [painting]);
  // Without the variants and the exchange rates, the price would be a median of only some of the listings.
  const settled = fx !== undefined && variantsState !== 'loading';
  const live = settled && !painting && shownId === modelId ? received : null;
  const liveState = !painting && (settled || pricesState === 'error') ? pricesState : 'loading';
  const [newRegion, setNewRegion] = useState('Global');
  const [showGoneOffers, setShowGoneOffers] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const labels = useRef<HTMLDivElement>(null);
  const graph = useRef<HTMLElement>(null);
  const listingsPart = useRef<HTMLElement>(null);
  const peeling = useRef<(() => void)[]>([]);

  const known = Boolean(model);
  useEffect(() => {
    if (known || lookup !== 'loading') return;
    fetchModels([modelId])
      .then((items) => (items.length ? onModels(items) : setLookup('missing')))
      .catch(() => setLookup('failed'));
  }, [modelId, known, lookup, onModels]);

  // The server answers at once with the stored archive while it collects newer prices; fetch once more afterwards.
  const followUp = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const request = useRef<AbortController | undefined>(undefined);
  const stopLoading = useCallback(() => {
    request.current?.abort();
    clearTimeout(followUp.current);
  }, []);
  const loadLive = useCallback(() => {
    stopLoading();
    const { signal } = (request.current = new AbortController());
    const url = `/api/market/live?${new URLSearchParams({ modelId })}`;
    return fetch(url, { signal })
      .then(async (r) => {
        // An error page is not JSON.
        const d = (await r.json().catch(() => null)) as (LiveResult & { error?: string }) | null;
        if (!r.ok || !d) throw new Error(d?.error || 'Prices are not available right now.');
        setReceived(d);
        setPricesState('ready');
        if (d.refreshing)
          followUp.current = setTimeout(() => {
            fetch(url, { signal })
              .then((n): Promise<LiveResult | null> | null => (n.ok ? n.json() : null))
              .catch(() => null)
              .then((n: LiveResult | null) =>
                setReceived((shown) => (n || shown) && { ...(n || shown!), refreshing: false }),
              );
          }, 15_000);
      })
      .catch((e) => {
        if (signal.aborted) return;
        setLiveError(e instanceof TypeError ? 'Could not reach DuckWatch. Check your connection.' : e.message);
        setPricesState('error');
      });
  }, [modelId, stopLoading]);
  const opened = useRef(modelId);
  useEffect(() => {
    // The server allows only a few price checks a minute, so variants passed over quickly are not asked for.
    const settling = setTimeout(loadLive, opened.current === modelId ? 0 : PAINT_MS / 2);
    opened.current = '';
    return () => {
      clearTimeout(settling);
      stopLoading();
    };
  }, [loadLive, stopLoading, modelId]);
  const retryLive = () => {
    setPricesState('loading');
    setLiveError('');
    loadLive();
  };
  const othersToLoad = showSimilar && (live?.otherSimilar ?? 0) > 0 && otherSimilar?.modelId !== modelId;
  useEffect(() => {
    if (!othersToLoad) return;
    const controller = new AbortController();
    fetch(`/api/market/live?${new URLSearchParams({ modelId, similar: '1' })}`, { signal: controller.signal })
      .then((r): Promise<{ listings?: LiveListing[] }> | { listings?: LiveListing[] } =>
        r.ok ? r.json() : { listings: [] },
      )
      .then((d: { listings?: LiveListing[] }) => setOtherSimilar({ modelId, listings: d.listings || [] }))
      .catch(() => undefined);
    return () => controller.abort();
  }, [othersToLoad, modelId]);
  const othersLoaded = otherSimilar?.modelId === modelId ? otherSimilar.listings : null;

  const scope = priceScope(prefs);
  // Other dials/bracelets of the same reference, for the picker under the photo.
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/catalog?${new URLSearchParams({ variants: modelId })}&${scope}`, {
      signal: controller.signal,
    })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<{ items?: Model[] }>;
      })
      .then((d) => {
        setVariants(d.items || []);
        setVariantsState('ready');
      })
      .catch(() => {
        // Variants already known stay: only their prices are the old ones.
        if (!controller.signal.aborted) setVariantsState((s) => (s === 'ready' ? s : 'failed'));
      });
    return () => controller.abort();
  }, [modelId, scope]);

  useEffect(() => {
    if (!model) return;
    const controller = new AbortController();
    const line = model.name
      .split(/[\s/]+/)
      .slice(0, /^\d{2}/.test(model.name.split(/\s+/)[1] || '') ? 2 : 1)
      .join(' ');
    fetch(`/api/catalog?${new URLSearchParams({ q: line, brand: model.brand, limit: '9' })}&${scope}`, {
      signal: controller.signal,
    })
      .then((r) => r.json() as Promise<{ items?: Model[] }>)
      .then((d) => {
        const others = (d.items || []).filter((m) => m.id !== model.id).slice(0, 8);
        setRelated(others);
        // Known before one is opened, so its page shows at once.
        onModels(others);
      })
      .catch(() => {
        if (!controller.signal.aborted) setRelated([]);
      });
    return () => controller.abort();
  }, [model, scope, onModels]);

  if ((lookup === 'failed' || lookup === 'missing') && !model) {
    const missing = lookup === 'missing';
    return (
      <ErrorView
        title={missing ? 'Watch not found' : 'Could not load this watch'}
        onHome={() => onNavigate({ view: 'home' })}
      >
        {missing ? 'This reference is not in the catalog.' : 'Check your connection and reload the page.'}
      </ErrorView>
    );
  }
  if (!model) return <BalanceSpring label="Loading watch…" />;

  // Prices in other currencies are converted with ECB reference rates and marked as converted.
  const toCur = (price: number, cur: string) =>
    cur === prefs.currency ? price : convertPrice(price, cur, prefs.currency, fx ?? null);
  const listings: LiveListing[] = [...(live?.listings || []), ...(othersLoaded || [])].flatMap((l) => {
    const p = toCur(l.price, l.currency);
    return p === null
      ? []
      : [
          l.currency === prefs.currency
            ? l
            : {
                ...l,
                price: Math.round(p),
                currency: prefs.currency,
                originalPrice: l.price,
                originalCurrency: l.currency,
              },
        ];
  });
  const convertedCount = listings.filter((l) => l.originalCurrency && l.match !== 'similar').length;
  const liveIn = (l: LiveListing) =>
    l.currency === prefs.currency && inRegions(l.country, prefs.regions) && l.observedAt >= periodStart(prefs.period);
  // Priced listings: the complete reference, or the base reference with the variant unstated (labelled on each card).
  // Dial scope. All dials: every listing naming the base reference, whatever its dial (other-dial listings are archived
  // as "similar" for the open variant). One dial: the complete variant reference, or the base reference plus this
  // dial's color; variants the catalog gives no single dial color keep "dial not stated" listings.
  const base = baseReference(model.reference);
  const hasVariants = variants.length > 1;
  const allDials = hasVariants && prefs.dialScope !== 'dial';
  const dialKnown = expectedDial(model.name).size === 1;
  const countsIn = (all: boolean) => (l: LiveListing) =>
    all
      ? l.identity
        ? ['exact', 'reference'].includes(
            classifyIdentity(
              l.title,
              { ...model, reference: base, name: model.name.split('/')[0] },
              l.identity,
              l.matchDetails,
            ) || '',
          )
        : l.match !== 'similar' || exactMatch(l.title, { brand: model.brand, reference: base }, l.matchDetails)
      : l.match === 'exact' ||
        (l.match === 'reference' &&
          (!hasVariants || !dialKnown || namesDial(`${l.title} ${l.matchDetails || ''}`, model.name)));
  const counts = countsIn(allDials);
  // Listings counted only because of the scope are shown as same-reference listings.
  const exact = listings.filter(counts).map((l) => (l.match === 'similar' ? { ...l, match: 'reference' as const } : l));
  const similar = listings.filter((l) => !counts(l));
  const exactIn = exact.filter(liveIn);
  const similarIn = similar.filter(liveIn);
  // Market price: asking AND sold prices for this exact reference.
  const inScope = (o: { currency: string; country: string }) =>
    o.currency === prefs.currency && inRegions(o.country, prefs.regions);
  const periodOk = (d: string) => prefs.period === '36500' || d >= periodStart(prefs.period);
  const classifieds = new Set(['tori', 'finn', 'blocket', 'dba', 'ebay', 'kellotux', 'laatukellot']);
  /** The prices a median is taken from; with 3 or more complete-variant prices, only those count. */
  const pricePool = (from: LiveListing[], isVariant: (l: LiveListing) => boolean) => {
    const candidates = dedupeCrossPosts(
      from
        .map((l) => ({
          ...l,
          // Active marketplace listings count as current; forum posts count on their post date.
          date: l.status === 'asking' && classifieds.has(l.sourceId) ? l.observedAt : l.listedAt || l.observedAt,
        }))
        .filter((l) => inScope(l) && periodOk(l.date)),
    );
    const variant = candidates.filter(isVariant);
    return withoutOutliers(variant.length >= 3 ? variant : candidates, (l) => l.price);
  };
  const { kept: pool, dropped: outliers } = pricePool(exact, (l) => !allDials && l.match === 'exact');
  const marketPrice = median(pool.map((p) => p.price));
  const { lowest, forSale } = cheapest(pool);
  const otherCurrencies = (live?.listings || [])
    .filter((l) => l.match === 'exact' && !listings.some((x) => x.url === l.url))
    .map((l) => l.currency);
  const otherCurrency = otherCurrencies.length;
  const topOther = otherCurrencies.sort(
    (a, b) => otherCurrencies.filter((x) => x === b).length - otherCurrencies.filter((x) => x === a).length,
  )[0];
  const chosen = chosenListings(exactIn, listingChoice);
  // The charts hide the same far-off prices the market price excludes, so one deposit or typo cannot flatten the scale.
  const keptPrices = pool.map((p) => p.price);
  const inBand = (price: number) =>
    !outliers.length || !keptPrices.length || (price >= Math.min(...keptPrices) && price <= Math.max(...keptPrices));
  const historyPrices = [
    ...exactIn.map((l) => ({ date: l.listedAt || l.observedAt, price: l.price })),
    // Earlier asking prices of a listing, on the last day each was seen, at the listing's conversion rate.
    ...exactIn.flatMap((l) =>
      (l.priceChanges || []).map((c) => ({
        date: c.date,
        price: l.originalPrice ? Math.round((c.price * l.price) / l.originalPrice) : c.price,
      })),
    ),
  ].filter((p) => (prefs.period === '36500' || p.date >= periodStart(prefs.period)) && inBand(p.price));
  // Every date is passed on, so the graph can zoom out past the chosen time range.
  const points: ChartPoint[] = [...exact, ...(showSimilar ? similar : [])]
    .filter((l) => inScope(l) && inBand(l.price))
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
  const { change1y, medianDaysListed } = computeMetrics(
    exact
      .filter((l) => l.currency === prefs.currency && inRegions(l.country, prefs.regions))
      .map((l) => ({
        date: l.listedAt || l.observedAt,
        price: l.price,
        active: !l.archived && l.status === 'asking' && classifieds.has(l.sourceId),
        listedAt: l.listedAt,
      })),
  );
  const offers = (live?.retailOffers || [])
    .flatMap((l) => {
      const price = toCur(l.price, l.currency);
      return price === null
        ? []
        : [{ ...l, price, currency: prefs.currency, originalPrice: l.price, originalCurrency: l.currency }];
    })
    .sort((a, b) => a.price - b.price);
  const shopOffers = offers.filter(counts);
  // One offer per website: its cheapest in-stock one (eBay can have many dealer listings; it counts once).
  // Websites with nothing in stock any more keep their last seen offer, shown separately.
  const perSite = (offers: LiveListing[]) => {
    const best = new Map<string, LiveListing>();
    for (const l of offers) if (!best.has(l.sourceId) || l.price < best.get(l.sourceId)!.price) best.set(l.sourceId, l);
    return [...best.values()].sort((a, b) => a.price - b.price);
  };
  // New price by region: an offer's item location, or the shop's home country when the offer has none.
  const offerCountry = (l: LiveListing) =>
    l.country !== 'UNKNOWN' ? l.country : defaultSources.find((s) => s.id === l.sourceId)?.country || 'UNKNOWN';
  const newRegions: [string, string][] = [
    ['Global', 'All'],
    ['EU', 'Europe'],
    ['GB', 'UK'],
    ['US', 'US'],
    ['Asia', 'Asia'],
    ['JP', 'Japan'],
    ['HK', 'Hong Kong'],
  ];
  const offersIn = (r: string) => shopOffers.filter((l) => r === 'Global' || inRegion(offerCountry(l), r));
  const sitesIn = (r: string) => {
    const current = perSite(offersIn(r).filter((l) => !l.archived));
    return {
      current,
      gone: perSite(offersIn(r).filter((l) => l.archived && !current.some((c) => c.sourceId === l.sourceId))),
    };
  };
  const medianOffer = (offers: LiveListing[]) => median(offers.map((l) => l.price));
  const allSites = sitesIn('Global');
  const currentShopOffers = allSites.current;
  const cheapestShop = currentShopOffers[0];
  const shopMedian = medianOffer(currentShopOffers);
  const newSites = sitesIn(newRegion);

  // Median price per dial variant, second-hand and new. A listing counts for a dial when it names that variant's
  // full reference, or the base reference plus the dial's colour (a shop's own dial field counts too).
  const baseListings = listings.filter((l) =>
    exactMatch(l.title, { brand: model.brand, reference: base }, l.matchDetails),
  );
  const forDial = (v: Model, l: LiveListing) =>
    exactMatch(l.title, v, l.matchDetails) ||
    namesDial(`${l.title} ${l.matchDetails || ''}${l.identity?.dial ? ` ${l.identity.dial} dial` : ''}`, v.name);
  const variantPrices = (v: Model | 'all'): VariantPrices => {
    const { kept: used } =
      v === 'all'
        ? pricePool(listings.filter(countsIn(true)), () => false)
        : pricePool(
            baseListings.filter((l) => forDial(v, l)),
            (l) => exactMatch(l.title, v, l.matchDetails),
          );
    const shops = perSite(offers.filter((l) => !l.archived && (v === 'all' ? countsIn(true)(l) : forDial(v, l))));
    return { used: median(used.map((l) => l.price)), fresh: medianOffer(shops) };
  };
  // Many prices to work out, so only once the list is opened.
  const listPrices =
    listOpen === null || (!live && liveState === 'loading')
      ? null
      : Object.fromEntries([
          ['all', variantPrices('all')],
          ...variants.map((v): [string, VariantPrices] => [v.id, variantPrices(v)]),
        ]);
  const shopOfferRow = (l: LiveListing, region?: string) => {
    const more = region ? offersIn(region).filter((o) => !o.archived && o.sourceId === l.sourceId).length - 1 : 0;
    return (
      <a
        key={l.url}
        className={cn(
          'flex items-center gap-4 border-t border-line-2 py-4 hover:text-accent-text [&_small]:mt-1 [&_small]:block [&_small]:text-xs [&_small]:leading-[1.6] [&_small]:text-ink-2 [&_strong]:text-[14px] [&_strong]:font-[550]',
          l.archived && 'opacity-60',
        )}
        href={l.url}
        target="_blank"
        rel="noreferrer"
      >
        <span className="min-w-0 flex-1">
          <strong>{sourceName(l.sourceId)}</strong>
          <small>
            {countries[offerCountry(l)] || 'Location not stated'} ·{' '}
            {l.archived
              ? `last seen ${fmtDate((l.lastSeenAt || l.collectedAt).slice(0, 10))}`
              : `in stock · checked ${fmtDate(l.observedAt)}`}
          </small>
          <small className="truncate">{l.title}</small>
          {more > 0 && <small>Cheapest of {more + 1} offers on this website</small>}
        </span>
        <span className="shrink-0 text-right">
          <strong>{money(l.price, l.currency)}</strong>
          {l.originalCurrency && l.originalCurrency !== prefs.currency && (
            <small>{money(l.originalPrice ?? null, l.originalCurrency)}</small>
          )}
        </span>
        <ArrowUpRight size={15} />
      </a>
    );
  };

  const listingDate = (l: LiveListing) => {
    if (l.archived && l.lastSeenAt) return { date: l.lastSeenAt.slice(0, 10), what: 'Last seen' };
    if (l.listedAt) {
      const sold = l.sourceId === 'huuto' || l.status === 'confirmed-sale';
      // Most classifieds only publish when an ad was last changed.
      const updated = classifieds.has(l.sourceId) && l.sourceId !== 'ebay';
      return { date: l.listedAt, what: sold ? 'Ended' : updated ? 'Updated' : 'Listed' };
    }
    // Kellotux marks an ad as sold without a sale date.
    return l.sourceId === 'kellotux' && l.status !== 'asking' ? { date: l.observedAt, what: 'Seen as sold' } : null;
  };
  const lowestDate = lowest && listingDate(lowest);

  const listingNote = (l: LiveListing) =>
    l.match === 'reference' && hasVariants && !allDials && !dialKnown ? 'Dial not stated' : null;
  const listingTable = (label: string, rows: LiveListing[], filters?: ListingChoice) => (
    <ListingTable
      label={label}
      listings={rows}
      sourceName={sourceName}
      dateOf={listingDate}
      noteOf={listingNote}
      filters={filters}
    />
  );

  /** Prices all variants together, or only this one. */
  const showVariant = (dialScope: Prefs['dialScope'], v: Model = model) => {
    if (v.id === model.id && dialScope === prefs.dialScope) return;
    const old = Array.from(labels.current!.children, (label) => copyOf(label as HTMLElement));
    peeling.current.forEach((stop) => stop());
    peeling.current = old.map((label, i) =>
      peelOff(label, labels.current!.children[i] as HTMLElement, i * NEXT_LABEL_MS),
    );
    const shown: Before = {
      to: v.id,
      photo: v.id !== model.id,
      // While still loading, the parts already have the heights from before.
      heights: live
        ? {
            labels: labels.current!.offsetHeight,
            graph: graph.current?.offsetHeight,
            listings: listingsPart.current?.offsetHeight,
          }
        : (before?.heights ?? {}),
      prices: live ? listPrices : (before?.prices ?? null),
    };
    setBefore(shown);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setPainting(shown);
    if (dialScope !== prefs.dialScope) onPrefs({ ...prefs, dialScope });
    if (v.id === model.id) return;
    photosLoaded([v]);
    onModels([v]);
    onNavigate({ view: 'watch', id: v.id }, true);
  };

  const scopeWords = hasVariants ? (allDials ? ', all variants' : ', this variant') : '';
  const listingPrice = (l: LiveListing | null | undefined) =>
    l ? `${l.originalCurrency && l.originalCurrency !== l.currency ? '≈ ' : ''}${money(l.price, l.currency)}` : '—';
  const family = (model as Model & { family?: string }).family;
  // Checking sources again while older results stay on screen.
  const refreshing = liveState === 'loading' && Boolean(live);
  const okSources = live?.sources.filter((s) => s.status === 'ok').length ?? 0;
  const regionName = regionNames(prefs.regions);
  const others = related.filter((m) => m.id !== model.id);
  const heights = liveState === 'loading' ? before?.heights : undefined;
  const photoLoader = (
    <BalanceSpring label="Loading photo…" className={cn('absolute inset-0 min-h-0', before && atOnce)} />
  );

  return (
    <div>
      <button type="button" className={cn(ui.button, '-mt-2 mb-2 -ml-3')} onClick={onBack}>
        <ArrowLeft size={18} strokeWidth={2.2} aria-hidden /> Back
      </button>
      <header className="mb-7 flex items-end justify-between gap-5 border-b border-line pb-5">
        <div className="min-w-0">
          <p className="mt-0 mb-1 text-xl font-semibold text-ink-2">
            {model.brand} {family || model.name}
            {model.nickname && !allDials && ` “${model.nickname}”`}
          </p>
          <h1 className="m-0 text-[44px] leading-[1.05] font-[650] tracking-[-1px] min-[761px]:max-[900px]:text-[30px] max-[760px]:text-[32px]">
            Ref. {model.reference}
          </h1>
        </div>
        <FavoriteButton modelId={model.id} className="static -mr-3 -mb-1.5 shrink-0" />
      </header>

      <section className="mb-5 grid grid-cols-[minmax(260px,0.85fr)_minmax(0,1.15fr)] items-start gap-[clamp(24px,3vw,40px)] max-[760px]:grid-cols-[minmax(0,1fr)] max-[760px]:gap-6">
        <div className="min-w-0">
          <Canvas className="mx-auto aspect-square w-full max-[760px]:max-w-[320px]">
            {painting?.photo ? (
              photoLoader
            ) : (
              <WatchPhoto
                key={model.imageUrl || model.id}
                model={model}
                fit
                cutout
                loader={photoLoader}
                className="absolute inset-0 m-auto size-[86%] animate-fade-in p-0 motion-reduce:animate-none"
                cutClassName="drop-shadow-[0_12px_16px_rgba(30,28,20,0.2)]"
              />
            )}
          </Canvas>
          {variants.length > 1 ? (
            <div className="mt-4">
              <VariantPicker
                variants={variants}
                current={model}
                all={allDials}
                priceNote={[periodWords[prefs.period], prefs.regions.length && regionName].filter(Boolean).join(', ')}
                currency={prefs.currency}
                prices={live ? listPrices : (before?.prices ?? listPrices)}
                open={listOpen}
                onOpen={(open) => {
                  setListOpen(open);
                  if (open) fetchLoaders();
                }}
                onChoose={showVariant}
              />
            </div>
          ) : (
            family && (
              <p className="mt-2.5 mb-0 text-center text-[13px] text-muted">
                {model.name}
                {model.size ? ` · ${model.size}` : ''}
              </p>
            )
          )}
          <div className="mt-3 text-center">
            <button className={ui.textBtn} onClick={() => setSpecsOpen(true)}>
              Model specifications <ChevronRight size={14} />
            </button>
          </div>
        </div>

        <div className="min-w-0">
          <div
            ref={labels}
            className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-4"
            // No jump while the prices of another variant load.
            style={{ minHeight: heights?.labels }}
          >
            <PriceLabel
              title="Market price"
              about={
                prefs.marketShows === 'median'
                  ? `The median of asking prices and published sales, ${periodWords[prefs.period]}${scopeWords}. Prices far from the rest are left out.`
                  : forSale || !lowest
                    ? `The lowest asking price for sale now${scopeWords}. Prices far from the rest are left out.`
                    : `None is for sale now, so this is the lowest price found, ${periodWords[prefs.period]}${scopeWords}.`
              }
              updating={liveState === 'loading'}
              price={
                liveState === 'loading' && !lowest ? (
                  <span className={priceSkeleton} aria-label="Loading market price" />
                ) : (
                  <strong className={cn('text-[34px] tracking-[-0.6px]', refreshing && updating)}>
                    {prefs.marketShows === 'median' ? money(marketPrice, prefs.currency) : listingPrice(lowest)}
                  </strong>
                )
              }
              shows={lowest && prefs.marketShows}
              onShows={(marketShows) => onPrefs({ ...prefs, marketShows })}
            >
              {!lowest ? (
                liveState === 'loading' ? (
                  'Checking marketplaces…'
                ) : liveState === 'error' ? (
                  'Could not check the prices'
                ) : hasVariants && !allDials ? (
                  'No prices for this variant yet'
                ) : (
                  'No prices found yet'
                )
              ) : prefs.marketShows === 'median' ? (
                <>
                  <span>as of {fmtDate(today())}</span>
                  {change1y !== null && (
                    <span className={cn('font-semibold', change1y >= 0 ? 'text-live' : 'text-danger')}>
                      {change1y >= 0 ? '+' : ''}
                      {(change1y * 100).toFixed(1)}% over 1 year
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span>
                    {[countries[lowest.country], lowestDate && `${lowestDate.what} ${fmtDate(lowestDate.date)}`]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  <a className={cn(ui.textBtn, 'text-xs')} href={lowest.url} target="_blank" rel="noreferrer">
                    See it at {sourceName(lowest.sourceId)} <ArrowUpRight size={13} aria-hidden />
                  </a>
                </>
              )}
            </PriceLabel>
            <PriceLabel
              title="Store price"
              about={
                prefs.storeShows === 'median'
                  ? `The median of the shops that sell it new, with the cheapest offer of each${scopeWords}.`
                  : `The cheapest new one in stock at the checked shops${scopeWords}.`
              }
              updating={liveState === 'loading'}
              price={
                liveState === 'loading' && !cheapestShop ? (
                  <span className={priceSkeleton} aria-label="Loading store prices" />
                ) : (
                  <strong className={cn('text-[26px] tracking-[-0.6px]', refreshing && updating)}>
                    {prefs.storeShows === 'median' && cheapestShop
                      ? money(shopMedian, prefs.currency)
                      : listingPrice(cheapestShop)}
                  </strong>
                )
              }
              shows={cheapestShop && prefs.storeShows}
              onShows={(storeShows) => onPrefs({ ...prefs, storeShows })}
            >
              <span>
                {!cheapestShop
                  ? liveState === 'loading'
                    ? 'Checking watch stores…'
                    : liveState === 'error'
                      ? 'Could not check the stores'
                      : 'Not for sale new at the checked stores'
                  : prefs.storeShows === 'median'
                    ? `${currentShopOffers.length} website${currentShopOffers.length === 1 ? '' : 's'}`
                    : `at ${sourceName(cheapestShop.sourceId)}`}
              </span>
              {(cheapestShop || allSites.gone.length > 0) && (
                <button className={cn(ui.textBtn, 'text-xs')} onClick={() => setNewOpen(true)}>
                  See prices and places <ChevronRight size={13} />
                </button>
              )}
            </PriceLabel>
          </div>

          <section className={cn(paper, 'mt-4 px-5 pt-2.5 pb-[18px]')} aria-labelledby="history-title">
            <div className="relative mb-1 flex items-center gap-1">
              <h2 id="history-title" className="m-0 mr-auto shrink-0 text-[15px] font-bold">
                Price history
              </h2>
              <Dropdown
                label="Regions"
                className="relative min-w-0"
                buttonClassName="max-w-full"
                panelClassName="right-2 w-[210px] px-4 py-2.5"
                button={
                  <>
                    <Globe2 size={16} className="shrink-0" aria-hidden />
                    <span className="sr-only">Regions:</span>
                    <span className="truncate">{regionName}</span>
                    <ChevronDown size={14} className="shrink-0" aria-hidden />
                  </>
                }
              >
                <CheckOption checked={!prefs.regions.length} onChange={() => onPrefs({ ...prefs, regions: [] })}>
                  {ALL_WORLD}
                </CheckOption>
                {regions.map(([region, name]) => (
                  <CheckOption
                    key={region}
                    checked={prefs.regions.includes(region)}
                    onChange={() => onPrefs({ ...prefs, regions: toggleRegion(prefs.regions, region) })}
                  >
                    {name}
                  </CheckOption>
                ))}
              </Dropdown>
              <InfoTip label="How to use the price history" className="-mr-3">
                Each dot is the median price of one {prefs.period === '36500' ? 'month' : 'week'}. Hold and drag from
                one dot to another to see how much the price changed between them.
              </InfoTip>
            </div>
            <Tabs
              label="Time range"
              size="sm"
              items={periods}
              value={prefs.period}
              onChange={(period) => onPrefs({ ...prefs, period })}
            />
            {liveState === 'loading' && !live ? (
              <BalanceSpring
                label="Loading price history…"
                className={cn('mt-2 mb-1 h-[240px] min-h-0', before && atOnce)}
              />
            ) : liveState === 'error' ? (
              <LoadFailed what="the price history" onRetry={retryLive} className="mt-2 mb-1 h-[240px]" />
            ) : (
              <PriceHistory key={prefs.period} prices={historyPrices} currency={prefs.currency} period={prefs.period} />
            )}
            <dl className="mt-3 mb-0 flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-xs [&_dd]:m-0 [&_dd]:font-semibold [&_dt]:text-ink-2 [&>div]:flex [&>div]:items-baseline [&>div]:gap-1.5 max-[760px]:text-[11px]">
              {[
                ['Prices found', liveState === 'error' ? '—' : pool.length.toLocaleString('en')],
                ['Typical time listed', medianDaysListed === null ? '—' : `${Math.round(medianDaysListed)} days`],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    {liveState === 'loading' && !live ? (
                      <span className={ui.skeletonLine} style={{ width: 60 }} />
                    ) : (
                      value
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <SourcesLine
            sources={live && live.sources.map(sourceLine)}
            note={convertedCount > 0 && fx && `Other currencies converted at ECB rates of ${fx.date}.`}
          >
            <span
              className={cn(
                'inline-block size-2 shrink-0 rounded-full bg-live shadow-[0_0_0_3px_#2f7d5726]',
                liveState === 'loading' && 'animate-blink bg-accent-strong',
                liveState === 'error' && 'bg-[#b8604a] shadow-[0_0_0_3px_#b8604a26]',
              )}
            />
            <span>
              {liveState === 'loading' ? (
                'Checking marketplaces…'
              ) : liveState === 'error' ? (
                liveError
              ) : (
                <>
                  Updated {live && ago(live.fetchedAt)} from {okSources} sources
                  {live?.refreshing && ' · checking for newer prices…'}
                  {otherCurrency > 0 && (
                    <>
                      {' '}
                      ·{' '}
                      <button
                        className={cn(ui.textBtn, 'underline')}
                        onClick={() => onPrefs({ ...prefs, currency: topOther })}
                      >
                        {otherCurrency} more in {topOther}
                      </button>
                    </>
                  )}
                </>
              )}
            </span>
          </SourcesLine>
        </div>
      </section>

      {(points.length > 0 || heights?.graph) && (
        <section
          ref={graph}
          className={cn(molding, 'relative mt-11 mb-5 p-[22px] max-[760px]:p-3')}
          style={{ minHeight: heights?.graph }}
          aria-label="Listings graph"
        >
          {points.length > 0 ? (
            <PriceScatter
              key={`${model.id} ${prefs.currency} ${prefs.dialScope}`}
              title="Listings graph"
              titleId="graph-title"
              points={points}
              currency={prefs.currency}
              period={prefs.period}
              marketPrice={marketPrice}
            />
          ) : (
            <BalanceSpring label="Loading listings graph…" className={cn('absolute inset-0 min-h-0', atOnce)} />
          )}
        </section>
      )}

      <section
        ref={listingsPart}
        style={{ minHeight: heights?.listings }}
        className={cn(paper, 'relative mt-11 mb-5 px-5 pt-2.5', liveState === 'loading' && ui.refreshing)}
        aria-busy={liveState === 'loading'}
      >
        <div className={cn(ui.panelHead, 'relative flex-wrap items-center gap-y-0 px-0 pt-0 pb-2')}>
          <h2 className="text-[15px] font-bold whitespace-nowrap">
            Listings{' '}
            {liveState !== 'error' && (
              <span className={cn(ui.countPill, 'text-ink-2')}>
                {filtersOn(listingChoice) ? `${chosen.length} of ${exactIn.length}` : exactIn.length}
              </span>
            )}
          </h2>
          {exactIn.length > 0 && (
            <ListingFilter
              listings={exactIn}
              value={listingChoice}
              onChange={setListingChoice}
              currency={prefs.currency}
            />
          )}
        </div>
        {liveState === 'loading' && !live ? (
          <BalanceSpring label="Loading listings…" className={cn('min-h-60', before && atOnce)} />
        ) : liveState === 'error' ? (
          <LoadFailed what="the listings" onRetry={retryLive} />
        ) : chosen.length ? (
          listingTable('Listings', chosen, listingChoice)
        ) : exactIn.length ? (
          <p className={cn(ui.mutedLine, 'px-0')}>
            No listings with these filters.{' '}
            <button className={ui.textBtn} onClick={() => setListingChoice(everyListing)}>
              Clear filters
            </button>
          </p>
        ) : (
          <p className={cn(ui.mutedLine, 'px-0')}>
            No listings for this reference in {prefs.currency}
            {prefs.regions.length ? ` in ${regionName}` : ''}.
          </p>
        )}
        {(similarIn.length > 0 || (live?.threads?.length ?? 0) > 0 || (live?.otherSimilar ?? 0) > 0) && (
          <div className="border-t border-line-2 pt-3.5 pb-[18px]">
            <button className={ui.textBtn} aria-expanded={showSimilar} onClick={() => setShowSimilar((v) => !v)}>
              {showSimilar ? 'Hide' : 'Show'} similar listings and unpriced threads (
              {similarIn.length + (live?.threads?.length ?? 0) + (othersLoaded ? 0 : (live?.otherSimilar ?? 0))}){' '}
              <ChevronRight size={14} className={showSimilar ? 'rotate-90' : ''} />
            </button>
            {showSimilar && (
              <>
                <p className={cn(ui.fine, 'mt-1 mb-3')}>
                  Similar listings may be another dial, bracelet or reference. They are never used for the market price.
                </p>
                {othersToLoad && <p className={cn(ui.mutedLine, 'px-0')}>Loading other models…</p>}
                {similarIn.length > 0 && listingTable('Similar listings', similarIn)}
                {(live?.threads?.length ?? 0) > 0 && (
                  <ul className="m-0 mb-1.5 list-none p-0 [&_a]:inline-flex [&_a]:items-center [&_a]:gap-[3px] [&_a]:text-accent-text [&_li]:flex [&_li]:flex-wrap [&_li]:justify-between [&_li]:gap-3 [&_li]:border-t [&_li]:border-line-2 [&_li]:py-1.5 [&_li]:text-[13px] [&_small]:text-muted">
                    {live!.threads!.map((t) => (
                      <li key={t.url}>
                        <a href={t.url} target="_blank" rel="noreferrer">
                          {t.title} <ArrowUpRight size={12} />
                        </a>
                        <small>
                          {t.source} · {fmtDate(t.date)} · price not in preview
                        </small>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        )}
      </section>

      {others.length > 0 && (
        <section className="mt-11">
          <div className={ui.sectionHead}>
            <h2>Related watches</h2>
            <button
              className={cn(ui.textBtn, 'ml-auto')}
              onClick={() => onNavigate({ view: 'home', brand: model.brand })}
            >
              More {model.brand} <ChevronRight size={14} />
            </button>
          </div>
          <ScrollRow label="Related watches" large>
            {others.map((m) => (
              <WatchCard key={m.id} model={m} small onOpen={() => onNavigate({ view: 'watch', id: m.id })} />
            ))}
          </ScrollRow>
        </section>
      )}

      {/* Cards show 1 year and all dials, in the chosen regions; save this page's price only when it matches. */}
      {liveState === 'ready' &&
        variantsState === 'ready' &&
        fx &&
        marketPrice !== null &&
        prefs.period === '365' &&
        (!hasVariants || allDials) && (
          <RememberPrice
            id={model.id}
            scope={scope}
            market={{ price: Math.round(marketPrice), currency: prefs.currency, count: pool.length }}
          />
        )}
      {newOpen && (
        <Modal label={`New price · Ref. ${model.reference}`} className="w-[640px]" onClose={() => setNewOpen(false)}>
          <h2 className="mt-0 mr-8 mb-1.5">New price · Ref. {model.reference}</h2>
          <p className="mt-0 mb-3.5 text-[13px] text-muted">
            Where it is for sale new: one offer per website (its cheapest), prices in {prefs.currency}.
          </p>
          <Tabs
            label="Region"
            className="mt-0 mb-1 flex-wrap px-0 [&_button]:flex [&_button]:flex-col [&_button]:items-start [&_button]:gap-0.5 [&_small]:text-[11px] [&_small]:font-medium [&_small]:text-muted"
            divider
            items={newRegions.map(([r, label]) => {
              const { current } = sitesIn(r),
                value = medianOffer(current);
              return [
                r,
                <>
                  {label}
                  <small>{value === null ? 'none' : `${money(value, prefs.currency)} · ${current.length}`}</small>
                </>,
              ] as const;
            })}
            value={newRegion}
            onChange={setNewRegion}
          />
          {newSites.current.length ? (
            <div>{newSites.current.map((l) => shopOfferRow(l, newRegion))}</div>
          ) : (
            <p className={cn(ui.mutedLine, 'px-0 pt-4 pb-1')}>
              Not for sale new{' '}
              {newRegion === 'Global'
                ? 'at the checked stores'
                : `in ${newRegions.find(([r]) => r === newRegion)?.[1]}`}{' '}
              right now.
            </p>
          )}
          {newSites.gone.length > 0 && (
            <div className="border-t border-line-2 pt-3.5 pb-[18px]">
              <button
                className={ui.textBtn}
                aria-expanded={showGoneOffers}
                onClick={() => setShowGoneOffers((v) => !v)}
              >
                {showGoneOffers ? 'Hide' : 'Show'} {newSites.gone.length} no longer listed{' '}
                <ChevronRight size={14} className={showGoneOffers ? 'rotate-90' : ''} />
              </button>
              {showGoneOffers && <div>{newSites.gone.map((l) => shopOfferRow(l))}</div>}
            </div>
          )}
          <p className={cn(ui.fine, 'mt-3.5 mb-0')}>
            Checked: eBay dealers (US, EU, Asia), Laatukellot and Keskisen Kello (Finland), Commit Ginza (Japan, tax
            included), 28 Watches (Hong Kong). Store asking prices, not official retail.
          </p>
        </Modal>
      )}
      {specsOpen && (
        <ModelSpecs
          model={model}
          onClose={() => setSpecsOpen(false)}
          onOpen={(id) => {
            setSpecsOpen(false);
            onNavigate({ view: 'watch', id });
          }}
        />
      )}
    </div>
  );
}
