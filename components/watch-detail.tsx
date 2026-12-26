'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, ChevronDown, ChevronRight, ChevronsRight, Watch } from 'lucide-react';
import { convertPrice, countries, defaultSources, inRegion, money, type Model } from '../lib/market';
import { baseReference } from '../lib/collectors/matching/reference';
import { exactMatch } from '../lib/collectors/matching/classify';
import { classifyIdentity } from '../lib/collectors/matching/structured';
import { expectedDial, namesDial } from '../lib/collectors/matching/dial';
import { listingKind } from '../lib/market-archive/listings';
import PriceHistory from './price-history';
import PriceScatter, { type ChartPoint } from './price-scatter';
import { computeMetrics, dedupeCrossPosts, median, withoutOutliers } from '../lib/metrics';
import ModelSpecs from './model-specs';
import LoadFailed from './load-failed';
import { closeOverlay, Modal } from './overlay';
import { fetchModels, RememberPrice } from './price-cache';
import { FavoriteButton } from './favorites';
import BalanceSpring from './balance-spring';
import WatchPhoto, { NoPhotoIcon } from './watch-photo';
import { Tabs } from './tabs';
import { WatchCard } from './home-view';
import {
  periodStart,
  periods,
  regions,
  today,
  type LiveListing,
  type LiveResult,
  type LoadState,
  type Prefs,
  type Route,
} from './shared';
import { cn, ui } from './ui';

const listingMeta = 'text-xs leading-[1.5] text-ink-2';
const priceRow = cn(
  'flex items-center justify-between gap-4 border-t border-line-2 px-[22px] py-[18px] first:border-t-0',
  'max-[1000px]:flex-wrap max-[1000px]:gap-3 max-[1000px]:px-[18px] max-[1000px]:py-4 max-[560px]:flex-wrap',
  'min-[761px]:max-[1000px]:[&>div:first-child]:min-w-0 min-[761px]:max-[1000px]:[&>div:first-child]:flex-1',
  '[&_h3]:m-0 [&_h3]:flex [&_h3]:items-center [&_h3]:gap-1.5 [&_h3]:text-lg [&_h3]:font-semibold',
  '[&_p]:mt-1 [&_p]:mb-0 [&_p]:text-[13px] [&_p]:text-muted [&_p_a]:inline-flex [&_p_a]:items-center [&_p_a]:gap-0.5 [&_p_a]:text-accent-text',
);
const priceValue = cn(
  'ml-auto flex flex-col items-end gap-0.5 text-right min-[761px]:max-[1000px]:shrink-0',
  '[&>a]:inline-flex [&>a]:items-center [&>a]:gap-1.5 [&_small]:text-xs [&_small]:text-muted',
  '[&_small_a]:inline-flex [&_small_a]:items-center [&_small_a]:gap-0.5 [&_small_a]:whitespace-nowrap [&_small_a]:text-accent-text',
);
const priceStrong = 'inline-flex items-center gap-2 text-[26px] tracking-[-0.6px]';
const priceSkeleton = cn(ui.skeletonLine, 'mb-1 h-8 w-[150px] rounded-lg');
const updating = 'animate-soft-pulse motion-reduce:animate-none';
const sourceChip =
  'inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1 text-xs text-ink-2 [&_a]:inline-flex [&_a]:items-center [&_a]:gap-0.5 [&_a]:font-semibold [&_a]:text-accent-text [&_small]:text-muted';
const chipDot = (status: string) =>
  cn(
    'size-[7px] rounded-full',
    status === 'ok'
      ? 'bg-live'
      : status === 'blocked' || status === 'error'
        ? 'bg-[#b8604a]'
        : status === 'credentials_required'
          ? 'bg-accent-strong'
          : 'bg-muted',
  );
const listingGrid = 'grid grid-cols-[repeat(auto-fill,minmax(min(300px,100%),1fr))] gap-3 px-[22px] pb-[22px]';
const LISTINGS_SHOWN = 12;
const periodWords: Record<string, string> = {
  30: 'past month',
  90: 'past 3 months',
  180: 'past 6 months',
  365: 'past year',
  36500: 'all time',
};
const dialOption = (active: boolean) =>
  cn(
    'flex min-h-14 items-center gap-2.5 rounded-xl border border-line bg-white px-3 py-2 text-left text-ink hover:border-[#f1d77a]',
    active && 'border-ink shadow-[0_0_0_1px_var(--color-ink)] hover:border-ink',
  );

type Props = {
  modelId: string;
  model: Model | undefined;
  prefs: Prefs;
  onPrefs: (p: Prefs) => void;
  onNavigate: (r: Route) => void;
  onBack: () => void;
  onModels: (ms: Model[]) => void;
  fx?: import('../lib/market').Fx | null;
};

/** Swatch colors for the dial names the catalog uses. */
const dialSwatch: Record<string, string> = {
  black: '#16181a',
  white: '#f4f4f0',
  blue: '#234a8c',
  green: '#1f5c3d',
  silver: '#c3c7cb',
  grey: '#7d8288',
  champagne: '#d8c39a',
  brown: '#6b4a33',
  pink: '#e8b4c0',
  purple: '#5d3a78',
  red: '#a3262a',
  orange: '#db7a2c',
  yellow: '#e4c44c',
  salmon: '#f1a58b',
  turquoise: '#3fb3b0',
  beige: '#d9cbb0',
  ivory: '#f1ead6',
  slate: '#4b5661',
  rhodium: '#8f9499',
  anthracite: '#3a3d40',
  cream: '#efe5cc',
  coral: '#ef7f69',
};

const sourceName = (id: string) => defaultSources.find((s) => s.id === id)?.name || id;

function ago(iso: string) {
  const m = Math.round((Date.now() - +new Date(iso)) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
}

export default function WatchDetail({
  modelId,
  model,
  prefs,
  onPrefs,
  onNavigate,
  onBack,
  onModels,
  fx = null,
}: Props) {
  const [live, setLive] = useState<LiveResult | null>(null);
  const [liveState, setLiveState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [liveError, setLiveError] = useState('');
  const [lookup, setLookup] = useState<LoadState | 'missing'>('loading');
  const [showSimilar, setShowSimilar] = useState(false);
  // Other models stored for this watch are not in the first load; they arrive when "Show similar" is opened.
  const [otherSimilar, setOtherSimilar] = useState<{ modelId: string; listings: LiveListing[] } | null>(null);
  const [related, setRelated] = useState<Model[]>([]);
  const [showAllListings, setShowAllListings] = useState(false);
  const [showSources, setShowSources] = useState(false);
  const [specsOpen, setSpecsOpen] = useState(false);
  const [variants, setVariants] = useState<Model[]>([]);
  const [variantQuery, setVariantQuery] = useState('');
  const [newRegion, setNewRegion] = useState('Global');
  const [showGoneOffers, setShowGoneOffers] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [dialsOpen, setDialsOpen] = useState(false);
  const dialsDialog = useRef<HTMLDialogElement>(null);

  const known = Boolean(model);
  useEffect(() => {
    if (known || lookup !== 'loading') return;
    fetchModels([modelId])
      .then((items) => (items.length ? onModels(items) : setLookup('missing')))
      .catch(() => setLookup('failed'));
  }, [modelId, known, lookup, onModels]);

  // The server answers at once with the stored archive while it collects newer prices; fetch once more afterwards.
  const followUp = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const loadLive = useCallback(() => {
    clearTimeout(followUp.current);
    const url = `/api/market/live?${new URLSearchParams({ modelId })}`;
    return fetch(url)
      .then(async (r) => {
        // An error page is not JSON.
        const d = (await r.json().catch(() => null)) as (LiveResult & { error?: string }) | null;
        if (!r.ok || !d) throw new Error(d?.error || 'Prices are not available right now.');
        setLive(d);
        setLiveState('ready');
        if (d.refreshing)
          followUp.current = setTimeout(() => {
            fetch(url)
              .then((n): Promise<LiveResult | null> | null => (n.ok ? n.json() : null))
              .catch(() => null)
              .then((n: LiveResult | null) =>
                setLive((shown) => (n || shown) && { ...(n || shown!), refreshing: false }),
              );
          }, 15_000);
      })
      .catch((e) => {
        setLiveError(e instanceof TypeError ? 'Could not reach DuckWatch. Check your connection.' : e.message);
        setLiveState('error');
      });
  }, [modelId]);
  useEffect(() => {
    loadLive();
    return () => clearTimeout(followUp.current);
  }, [loadLive]);
  const retryLive = () => {
    setLiveState('loading');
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

  // Other dials/bracelets of the same reference, for the picker under the photo.
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/catalog?${new URLSearchParams({ variants: modelId, currency: prefs.currency })}`, {
      signal: controller.signal,
    })
      .then((r) => (r.ok ? (r.json() as Promise<{ items?: Model[] }>) : null))
      .then((d) => setVariants(d?.items || []))
      .catch(() => {});
    return () => controller.abort();
  }, [modelId, prefs.currency]);

  useEffect(() => {
    if (!model) return;
    const line = model.name
      .split(/[\s/]+/)
      .slice(0, /^\d{2}/.test(model.name.split(/\s+/)[1] || '') ? 2 : 1)
      .join(' ');
    fetch(`/api/catalog?${new URLSearchParams({ q: line, brand: model.brand, limit: '9', currency: prefs.currency })}`)
      .then((r) => r.json() as Promise<{ items?: Model[] }>)
      .then((d) => setRelated((d.items || []).filter((m) => m.id !== model.id).slice(0, 8)))
      .catch(() => setRelated([]));
  }, [model, prefs.currency]);

  if (lookup === 'failed' && !model) return <LoadFailed what="this watch" onRetry={() => setLookup('loading')} />;
  if (lookup === 'missing' && !model)
    return (
      <div className={ui.empty}>
        <Watch />
        <h3>Watch not found</h3>
        <p>This reference is not in the catalog.</p>
        <button className={ui.button} onClick={() => onNavigate({ view: 'home' })}>
          Back to search
        </button>
      </div>
    );
  if (!model) return <BalanceSpring label="Loading watch…" />;

  // Prices in other currencies are converted with ECB reference rates and marked as converted.
  const toCur = (price: number, cur: string) =>
    cur === prefs.currency ? price : convertPrice(price, cur, prefs.currency, fx);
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
    l.currency === prefs.currency && inRegion(l.country, prefs.region) && l.observedAt >= periodStart(prefs.period);
  // Priced listings: the complete reference, or the base reference with the variant unstated (labelled on each card).
  // Dial scope. All dials: every listing naming the base reference, whatever its dial (other-dial listings are archived
  // as "similar" for the open variant). One dial: the complete variant reference, or the base reference plus this
  // dial's color; variants the catalog gives no single dial color keep "dial not stated" listings.
  const base = baseReference(model.reference);
  const hasVariants = variants.length > 1;
  const variantTerms = variantQuery.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  const currentVariant = variants.find((v) => v.id === model.id);
  const shownVariants = variants.filter((v) =>
    variantTerms.every((term) => `${v.label} ${v.reference} ${v.nickname || ''}`.toLocaleLowerCase().includes(term)),
  );
  const allDials = hasVariants && prefs.dialScope !== 'dial';
  const dialKnown = expectedDial(model.name).size === 1;
  const counts = (l: LiveListing) =>
    allDials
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
  // Listings counted only because of the scope are shown as same-reference listings.
  const exact = listings.filter(counts).map((l) => (l.match === 'similar' ? { ...l, match: 'reference' as const } : l));
  const similar = listings.filter((l) => !counts(l));
  const exactIn = exact.filter(liveIn);
  const similarIn = similar.filter(liveIn);
  // Market price: asking AND sold prices for this exact reference.
  const inScope = (o: { currency: string; country: string }) =>
    o.currency === prefs.currency && inRegion(o.country, prefs.region);
  const periodOk = (d: string) => prefs.period === '36500' || d >= periodStart(prefs.period);
  const classifieds = new Set(['tori', 'finn', 'blocket', 'dba', 'ebay', 'kellotux', 'laatukellot']);
  const candidates = dedupeCrossPosts([
    // Active marketplace listings count as current; forum posts count on their post date.
    ...exact
      .map((l) => ({
        ...l,
        date: l.status === 'asking' && classifieds.has(l.sourceId) ? l.observedAt : l.listedAt || l.observedAt,
      }))
      .filter((l) => inScope(l) && periodOk(l.date))
      .map((l) => ({
        price: l.price,
        status: l.status,
        date: l.date,
        title: l.title,
        variant: l.match === 'exact',
      })),
  ]);
  // With enough complete-variant prices, the variant alone sets the price; otherwise same-reference listings fill in.
  const variantOnly = !allDials && candidates.filter((p) => p.variant).length >= 3;
  const { kept: pool, dropped: outliers } = withoutOutliers(
    variantOnly ? candidates.filter((p) => p.variant) : candidates,
    (p) => p.price,
  );
  const marketPrice = median(pool.map((p) => p.price));
  const otherCurrencies = (live?.listings || [])
    .filter((l) => l.match === 'exact' && !listings.some((x) => x.url === l.url))
    .map((l) => l.currency);
  const otherCurrency = otherCurrencies.length;
  const topOther = otherCurrencies.sort(
    (a, b) => otherCurrencies.filter((x) => x === b).length - otherCurrencies.filter((x) => x === a).length,
  )[0];
  const sortedExact = [...exactIn].sort((a, b) =>
    (b.listedAt || b.observedAt).localeCompare(a.listedAt || a.observedAt),
  );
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
      .filter((l) => l.currency === prefs.currency && inRegion(l.country, prefs.region))
      .map((l) => ({
        date: l.listedAt || l.observedAt,
        price: l.price,
        active: !l.archived && l.status === 'asking' && classifieds.has(l.sourceId),
        listedAt: l.listedAt,
      })),
  );
  const shopOffers = (live?.retailOffers || [])
    .filter(counts)
    .flatMap((l) => {
      const price = toCur(l.price, l.currency);
      return price === null
        ? []
        : [{ ...l, price, currency: prefs.currency, originalPrice: l.price, originalCurrency: l.currency }];
    })
    .sort((a, b) => a.price - b.price);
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
  const mean = (xs: number[]) => (xs.length ? xs.reduce((sum, x) => sum + x, 0) / xs.length : null);
  const average = (offers: LiveListing[]) => mean(offers.map((l) => l.price));
  const allSites = sitesIn('Global');
  const currentShopOffers = allSites.current;
  const cheapestShop = currentShopOffers[0];
  const shopAverage = average(currentShopOffers);
  const newSites = sitesIn(newRegion);

  // Average price per dial variant, second-hand and new. A listing counts for a dial when it names that variant's
  // full reference, or the base reference plus the dial's colour (a shop's own dial field counts too).
  const baseListings = listings.filter(
    (l) =>
      periodOk(l.listedAt || l.observedAt) &&
      exactMatch(l.title, { brand: model.brand, reference: base }, l.matchDetails),
  );
  const forDial = (v: Model, l: LiveListing) =>
    exactMatch(l.title, v, l.matchDetails) ||
    namesDial(`${l.title} ${l.matchDetails || ''}${l.identity?.dial ? ` ${l.identity.dial} dial` : ''}`, v.name);
  const usedAverage = (prices: number[]) => mean(withoutOutliers(prices, (x) => x).kept);
  const dialPrices = (v: Model) => {
    const used = baseListings.filter((l) => l.currency === prefs.currency && forDial(v, l)).map((l) => l.price);
    const shops = perSite(shopOffers.filter((l) => !l.archived && forDial(v, l)));
    return { used: usedAverage(used), fresh: average(shops) };
  };
  const fmtDate = (d: string) =>
    new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  // "Silver · Jubilee" → the dial as the title, the rest below it; the dial is not always named first.
  const dialTitle = (v: Model) => {
    const parts = (v.label || v.reference).split(' · ');
    const at = Math.max(
      0,
      parts.findIndex((p) => v.dial && p.toLowerCase().includes(v.dial)),
    );
    return { title: parts[at].replace(/\s+-\s+/g, ' '), rest: parts.filter((_, i) => i !== at).join(' · ') };
  };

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
    if (l.archived && l.lastSeenAt) return `Last seen ${fmtDate(l.lastSeenAt.slice(0, 10))}`;
    if (l.listedAt) {
      const sold = l.sourceId === 'huuto' || l.status === 'confirmed-sale';
      // Most classifieds only publish when an ad was last changed.
      const updated = classifieds.has(l.sourceId) && l.sourceId !== 'ebay';
      return `${sold ? 'Ended' : updated ? 'Updated' : 'Listed'} ${fmtDate(l.listedAt)}`;
    }
    // Kellotux marks an ad as sold without a sale date.
    return l.sourceId === 'kellotux' && l.status !== 'asking' ? `Seen as sold ${fmtDate(l.observedAt)}` : null;
  };

  const listingCard = (l: LiveListing) => {
    const was = l.priceChanges?.at(-1)?.price;
    const reduced = was !== undefined && was > (l.originalPrice ?? l.price);
    const place = [
      sourceName(l.sourceId),
      countries[l.country] || l.country,
      l.condition === 'new' ? 'New' : l.condition !== 'unknown' ? 'Used' : null,
    ];
    const details = [
      listingDate(l),
      reduced ? `Reduced from ${money(was, l.originalCurrency || l.currency)}` : null,
      l.match === 'reference' && hasVariants && !allDials && !dialKnown ? 'Dial not stated' : null,
    ];
    return (
      <a
        key={l.url}
        className="group flex min-w-0 gap-3.5 rounded-xl border border-line bg-white p-3 hover:border-[#c0beb9]"
        href={l.url}
        target="_blank"
        rel="noreferrer"
      >
        <span className="grid size-[104px] shrink-0 place-items-center overflow-hidden rounded-lg bg-[#f0efee] text-muted">
          {l.image ? (
            <img className="size-full object-cover" src={l.image} alt="" loading="lazy" referrerPolicy="no-referrer" />
          ) : (
            <NoPhotoIcon />
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <strong className="text-[18px] leading-tight font-semibold">
              {l.originalCurrency ? '≈ ' : ''}
              {money(l.price, l.currency)}
            </strong>
            {l.originalCurrency && (
              <span className={listingMeta}>{money(l.originalPrice ?? null, l.originalCurrency)}</span>
            )}
            {l.status !== 'asking' && (
              <span className="text-xs font-semibold text-[#a65a1f]">
                {l.status === 'confirmed-sale' ? 'Sold' : 'Sold · last asking price'}
              </span>
            )}
          </span>
          <span className="mt-1 mb-2 line-clamp-2 text-[13px] leading-[1.4] group-hover:underline">{l.title}</span>
          <span className={cn(listingMeta, 'mt-auto')}>{place.filter(Boolean).join(' · ')}</span>
          <span className={listingMeta}>{details.filter(Boolean).join(' · ')}</span>
        </span>
      </a>
    );
  };

  const family = (model as Model & { family?: string }).family;
  // Checking sources again while older results stay on screen.
  const refreshing = liveState === 'loading' && Boolean(live);
  const okSources = live?.sources.filter((s) => s.status === 'ok').length ?? 0;
  const regionName = regions.find(([r]) => r === prefs.region)?.[1];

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
        <div className="sticky top-[84px] min-w-0 max-[760px]:static">
          <div className="relative mx-auto grid h-[clamp(300px,38vw,460px)] w-full max-w-[460px] place-items-center rounded-2xl bg-page max-[760px]:h-[clamp(240px,65vw,320px)] max-[760px]:max-w-[320px]">
            <WatchPhoto
              key={model.imageUrl || model.id}
              model={model}
              cutout
              className="absolute inset-0 box-border size-full object-contain px-[6%] py-[2%]"
              cutClassName="animate-cut-in px-[8%] py-[3%] mix-blend-normal drop-shadow-[0_22px_28px_rgba(30,28,20,0.16)] motion-reduce:animate-none"
            />
          </div>
          {variants.length > 1 ? (
            <div className="mt-4">
              <div
                className="grid grid-cols-2 gap-2 [&_small]:block [&_small]:text-xs [&_small]:text-muted [&_strong]:block [&_strong]:truncate [&_strong]:text-[14px] [&_strong]:font-semibold"
                role="group"
                aria-label="Which dials the prices cover"
              >
                <button
                  className={dialOption(allDials)}
                  aria-pressed={allDials}
                  onClick={() => onPrefs({ ...prefs, dialScope: 'all' })}
                >
                  <span className="grid grid-cols-[repeat(2,14px)] gap-[3px]" aria-hidden>
                    {variants.slice(0, 4).map((v) => (
                      <i
                        key={v.id}
                        className="size-3.5 rounded-full border border-[#0002]"
                        style={{ background: (v.dial && dialSwatch[v.dial]) || '#bbb' }}
                      />
                    ))}
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong>All variants</strong>
                    <small>
                      {variants.length} variants of Ref. {base}
                    </small>
                  </span>
                </button>
                <button
                  className={dialOption(!allDials)}
                  aria-pressed={!allDials}
                  aria-haspopup="dialog"
                  onClick={() => setDialsOpen(true)}
                >
                  {!allDials && currentVariant ? (
                    <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden">
                      <WatchPhoto model={currentVariant} credit={false} className="p-0" />
                    </span>
                  ) : (
                    <span
                      className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-accent-text"
                      aria-hidden
                    >
                      <ChevronsRight size={15} />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <strong>{!allDials && currentVariant ? currentVariant.label : 'Choose a variant'}</strong>
                    <small>{!allDials ? 'This variant only · change' : 'Price one variant'}</small>
                  </span>
                  <ChevronRight size={15} />
                </button>
              </div>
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
            className={cn(
              'overflow-hidden rounded-2xl border border-line bg-white',
              liveState === 'loading' && ui.refreshing,
            )}
            aria-busy={liveState === 'loading'}
          >
            <div className={cn(priceRow, 'bg-surface-2')}>
              <div>
                <h3>Market price</h3>
                <p>
                  {liveState === 'loading' && marketPrice === null
                    ? 'Checking marketplaces…'
                    : marketPrice === null
                      ? liveState === 'error'
                        ? 'Could not check the prices'
                        : hasVariants && !allDials
                          ? 'No prices for this dial yet'
                          : 'No prices found yet'
                      : `Asking prices and published sales${hasVariants ? (allDials ? ' · all variants' : ' · this variant') : ''}`}
                </p>
              </div>
              <div className={priceValue}>
                {liveState === 'loading' && marketPrice === null ? (
                  <span className={priceSkeleton} aria-label="Loading market price" />
                ) : (
                  <strong className={cn(priceStrong, 'text-[34px] max-[560px]:text-[26px]', refreshing && updating)}>
                    {money(marketPrice, prefs.currency)}
                  </strong>
                )}
                {marketPrice !== null && <small>as of {fmtDate(today())}</small>}
                {marketPrice !== null && change1y !== null && (
                  <small className={cn('font-semibold', change1y >= 0 ? 'text-live!' : 'text-danger!')}>
                    {change1y >= 0 ? '+' : ''}
                    {(change1y * 100).toFixed(1)}% over 1 year
                  </small>
                )}
              </div>
            </div>
            <div className={priceRow}>
              <div>
                <h3>Store price (new)</h3>
                <p>
                  {cheapestShop
                    ? `Average of ${currentShopOffers.length} website${currentShopOffers.length === 1 ? '' : 's'}, cheapest offer each${allDials ? ' · all dials' : ''}`
                    : liveState === 'loading'
                      ? 'Checking watch stores…'
                      : liveState === 'error'
                        ? 'Could not check the stores'
                        : 'Not for sale new at the checked stores'}
                </p>
                {(cheapestShop || allSites.gone.length > 0) && (
                  <button className={cn(ui.textBtn, 'mt-1.5 text-xs')} onClick={() => setNewOpen(true)}>
                    See prices and places <ChevronRight size={13} />
                  </button>
                )}
              </div>
              <div className={priceValue}>
                {liveState === 'loading' && !cheapestShop ? (
                  <span className={priceSkeleton} aria-label="Loading store prices" />
                ) : cheapestShop && shopAverage !== null ? (
                  <>
                    <strong className={cn(priceStrong, refreshing && updating)}>
                      {money(shopAverage, prefs.currency)}
                    </strong>
                    <small>
                      lowest {money(cheapestShop.price, prefs.currency)} at {sourceName(cheapestShop.sourceId)}
                    </small>
                  </>
                ) : (
                  <strong>—</strong>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-line bg-white px-[18px] pb-3.5">
            <Tabs
              label="Region"
              className="-mx-[18px] mb-3 flex-wrap px-3"
              divider
              items={regions}
              value={prefs.region}
              onChange={(region) => onPrefs({ ...prefs, region })}
            />
            <Tabs
              label="Time range"
              size="sm"
              items={periods}
              value={prefs.period}
              onChange={(period) => onPrefs({ ...prefs, period })}
            />
            {liveState === 'loading' && !live ? (
              <BalanceSpring label="Loading price history…" className="mt-2 mb-1 h-[240px] min-h-0" />
            ) : liveState === 'error' ? (
              <LoadFailed what="the price history" onRetry={retryLive} className="mt-2 mb-1 h-[240px]" />
            ) : (
              <PriceHistory prices={historyPrices} currency={prefs.currency} period={prefs.period} />
            )}
          </div>

          <dl className="mt-3.5 mb-0 grid grid-cols-2 gap-3 [&_dd]:m-0 [&_dd]:text-[22px] [&_dd]:font-semibold [&_dd]:tracking-[-0.4px] [&_dt]:mb-0.5 [&_dt]:text-[13px] [&_dt]:text-ink-2 [&>div]:rounded-xl [&>div]:border [&>div]:border-line [&>div]:bg-white [&>div]:px-4 [&>div]:py-3.5">
            {[
              [
                `Prices found, ${periodWords[prefs.period]}`,
                liveState === 'error' ? '—' : pool.length.toLocaleString('en'),
              ],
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

          <div
            className="mx-0.5 mt-3.5 mb-0 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-muted"
            role="status"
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
            {live && (
              <button className={ui.textBtn} aria-expanded={showSources} onClick={() => setShowSources((v) => !v)}>
                Sources <ChevronDown size={13} className={showSources ? 'rotate-90' : ''} />
              </button>
            )}
          </div>
          {showSources && live && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {live.sources.map((src) => (
                <span key={src.id} className={sourceChip} title={src.message}>
                  <span className={chipDot(src.status)} />
                  {src.name}
                  <small>
                    {src.status === 'ok'
                      ? src.count
                      : src.status === 'blocked'
                        ? 'blocked'
                        : src.status === 'credentials_required'
                          ? 'not connected'
                          : 'error'}
                  </small>
                  {src.searchUrl && src.status !== 'ok' && (
                    <a href={src.searchUrl} target="_blank" rel="noreferrer" aria-label={`Search ${src.name}`}>
                      <ArrowUpRight size={12} />
                    </a>
                  )}
                </span>
              ))}
              {convertedCount > 0 && fx && (
                <p className={cn(ui.fine, 'mt-1 mb-0 w-full')}>Other currencies converted at ECB rates of {fx.date}.</p>
              )}
            </div>
          )}
        </div>
      </section>

      {points.length > 0 && (
        <section
          className={cn(ui.panel, 'mt-11 overflow-visible p-[22px] max-[600px]:p-4')}
          aria-labelledby="graph-title"
        >
          <PriceScatter
            key={`${model.id} ${prefs.currency} ${prefs.dialScope}`}
            title="Listings graph"
            titleId="graph-title"
            points={points}
            currency={prefs.currency}
            period={prefs.period}
            marketPrice={marketPrice}
          />
        </section>
      )}

      {related.length > 0 && (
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
          <div className={ui.tileRow}>
            {related.map((m) => (
              <WatchCard key={m.id} model={m} onOpen={() => onNavigate({ view: 'watch', id: m.id })} />
            ))}
          </div>
        </section>
      )}

      <section
        className={cn(ui.panel, 'mt-11', liveState === 'loading' && ui.refreshing)}
        aria-busy={liveState === 'loading'}
      >
        <div className={ui.panelHead}>
          <h2>Listings {liveState !== 'error' && <span className={ui.countPill}>{exactIn.length}</span>}</h2>
        </div>
        {liveState === 'loading' && !live ? (
          <BalanceSpring label="Loading listings…" className="min-h-60" />
        ) : liveState === 'error' ? (
          <LoadFailed what="the listings" onRetry={retryLive} />
        ) : exactIn.length ? (
          <div className={listingGrid}>
            {(showAllListings ? sortedExact : sortedExact.slice(0, LISTINGS_SHOWN)).map(listingCard)}
          </div>
        ) : (
          <p className={ui.mutedLine}>
            No listings for this reference in {prefs.currency}
            {prefs.region !== 'Global' ? ` in ${regionName}` : ''}.
          </p>
        )}
        {!showAllListings && exactIn.length > LISTINGS_SHOWN && (
          <div className="px-[22px] pb-[22px] text-center">
            <button className={ui.button} onClick={() => setShowAllListings(true)}>
              Show all {exactIn.length.toLocaleString('en')} listings
            </button>
          </div>
        )}
        {(similarIn.length > 0 || (live?.threads?.length ?? 0) > 0 || (live?.otherSimilar ?? 0) > 0) && (
          <div className="border-t border-line-2 px-[22px] pt-3.5 pb-[18px]">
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
                {othersToLoad && <p className={ui.mutedLine}>Loading other models…</p>}
                {similarIn.length > 0 && <div className={cn(listingGrid, 'p-0')}>{similarIn.map(listingCard)}</div>}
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

      {/* Cards show the default view (1 year, all world, all dials); save this page's price only when it matches. */}
      {liveState === 'ready' &&
        marketPrice !== null &&
        prefs.region === 'Global' &&
        prefs.period === '365' &&
        (!hasVariants || allDials) && (
          <RememberPrice
            id={model.id}
            market={{ price: Math.round(marketPrice), currency: prefs.currency, count: pool.length }}
          />
        )}
      {dialsOpen && (
        <Modal
          label="Choose a variant"
          dialog={dialsDialog}
          className={cn(
            'flex w-[820px] flex-col overflow-hidden bg-white p-0! max-[600px]:p-0!',
            variants.length > 8 && 'h-[90vh]',
          )}
          onClose={() => setDialsOpen(false)}
        >
          <div className="px-7 pt-6 pb-4 max-[600px]:px-4 max-[600px]:pt-5">
            <h2 className="m-0 mr-10 text-[22px]">Choose a variant</h2>
            <p className="mt-1 mb-0 text-[14px] text-ink-2">
              Ref. {base} · average used price, {periodWords[prefs.period]}
            </p>
            {variants.length > 8 && (
              <input
                className="mt-4 h-12 rounded-xl px-4! text-[16px]! font-light"
                type="search"
                data-autofocus
                aria-label="Search variants"
                placeholder="Search by colour, bracelet or nickname"
                value={variantQuery}
                onChange={(e) => setVariantQuery(e.target.value)}
              />
            )}
          </div>
          <div
            className="grid min-h-0 flex-1 grid-cols-4 content-start gap-3 overflow-y-auto overscroll-contain px-7 pt-1 pb-7 [scrollbar-width:thin] max-[760px]:grid-cols-3 max-[600px]:grid-cols-2 max-[600px]:gap-2.5 max-[600px]:px-4"
            role="group"
            aria-label="Variants"
          >
            {shownVariants.map((v) => {
              const { used, fresh } = dialPrices(v);
              const { title, rest } = dialTitle(v);
              const selected = !allDials && v.id === model.id;
              return (
                <button
                  key={v.id}
                  className={cn(
                    'flex flex-col rounded-xl border border-line bg-white p-3 text-left hover:border-[#c0beb9]',
                    selected && 'border-ink shadow-[0_0_0_1px_var(--color-ink)] hover:border-ink',
                  )}
                  aria-pressed={selected}
                  onClick={() => {
                    if (prefs.dialScope !== 'dial') onPrefs({ ...prefs, dialScope: 'dial' });
                    closeOverlay(dialsDialog);
                    if (v.id !== model.id) onNavigate({ view: 'watch', id: v.id });
                  }}
                >
                  <span className="relative mb-3 grid h-[120px] w-full place-items-center overflow-hidden rounded-lg bg-[#f3f2f1]">
                    <WatchPhoto model={v} credit={false} className="absolute inset-0 scale-125 p-2" />
                  </span>
                  <strong className="text-[14px] leading-[1.3] font-semibold">{title}</strong>
                  <span className="mt-0.5 mb-2.5 text-xs leading-[1.45] text-ink-2">
                    {v.nickname && <span className="block">“{v.nickname}”</span>}
                    {rest && <span className="block">{rest}</span>}
                    <span className="block text-muted">{v.reference}</span>
                  </span>
                  {liveState === 'loading' && !live ? (
                    <span className={cn(ui.skeletonLine, 'mt-auto')} style={{ width: 70, height: 18 }} />
                  ) : (
                    <span className="mt-auto">
                      {used === null ? (
                        <span className="block text-[13px] text-muted">No used prices yet</span>
                      ) : (
                        <span className="block text-[17px] font-semibold">{money(used, prefs.currency)}</span>
                      )}
                      {fresh !== null && (
                        <span className="block text-xs text-ink-2">New {money(fresh, prefs.currency)}</span>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
            {shownVariants.length === 0 && (
              <p className="col-span-full m-0 py-8 text-center text-[14px] text-ink-2">
                No variant matches this search.
              </p>
            )}
          </div>
        </Modal>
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
                value = average(current);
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
