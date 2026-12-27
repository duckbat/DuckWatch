import { currencies, type Model, type Observation } from '../lib/market';

/** Filters of a results page; min and max are in the chosen currency. */
export type ResultFilters = { dial?: string; material?: string; min?: string; max?: string };
import type { Arrival } from './movement-run';

export const filterKeys = ['dial', 'material', 'min', 'max'] as const;
export type View = 'home' | 'watch' | 'favorites' | 'brands' | 'movement' | 'missing';
/** family: a model line of the brand, such as Submariner. */
export type Route = {
  view: View;
  id?: string;
  q?: string;
  brand?: string;
  family?: string;
  /** What was pressed to open the movement. Not in the address: a reload or a link starts it afresh. */
  from?: Arrival;
} & ResultFilters;
export type PriceShown = 'median' | 'lowest';
/** dialScope: price a reference across all its dials ('all') or only the open dial variant ('dial'). */
export type Prefs = {
  /** Where the sellers are; none chosen means the whole world. */
  regions: string[];
  currency: string;
  period: string;
  dialScope: 'all' | 'dial';
  /** What the two price labels on a watch's page show. */
  marketShows: PriceShown;
  storeShows: PriceShown;
  /** Favourites that need more than one row: in a pile per brand, or all laid out. */
  favorites: 'stacked' | 'spread';
};
export type LoadState = 'loading' | 'ready' | 'failed';
export type BrandFacet = { brand: string; count: number };
/** A model line in the menu, shown with the photo of its best-covered watch. */
export type ModelLine = { family: string; count: number; model: Model };
export type LiveListing = Observation & {
  title: string;
  collectedAt: string;
  match: 'exact' | 'reference' | 'similar';
  matchDetails?: string;
  history?: { date: string; price: number }[];
  priceChanges?: { date: string; price: number }[];
  identity?: import('../lib/collectors/core/listing').ListingIdentity;
  canonicalUrl?: string;
  image?: string;
  listedAt?: string;
  archived?: boolean;
  firstSeenAt?: string;
  lastSeenAt?: string;
  originalPrice?: number;
  originalCurrency?: string;
};
export type SourceStatus = {
  id: string;
  name: string;
  status: 'ok' | 'error' | 'credentials_required' | 'blocked';
  count: number;
  message?: string;
  searchUrl?: string;
};
export type LiveResult = {
  modelId: string;
  fetchedAt: string;
  listings: LiveListing[];
  retailOffers?: LiveListing[];
  sources: SourceStatus[];
  threads?: { title: string; url: string; date: string; source: string }[];
  refreshing?: boolean;
  otherSimilar?: number;
};

export const defaultPrefs: Prefs = {
  regions: [],
  currency: 'EUR',
  period: '365',
  dialScope: 'all',
  marketShows: 'median',
  storeShows: 'median',
  favorites: 'stacked',
};
/** The catalog query that prices cards in the visitor's currency and regions; also tells saved prices apart. */
export const priceScope = ({ currency, regions }: Pick<Prefs, 'currency' | 'regions'>) =>
  new URLSearchParams({ currency, ...(regions.length && { regions: [...regions].sort().join(',') }) }).toString();
export const regions: [string, string][] = [
  ['EU', 'Europe'],
  ['Nordic', 'Nordic'],
  ['GB', 'UK'],
  ['US', 'US'],
  ['Asia', 'Asia'],
  ['JP', 'Japan'],
  ['HK', 'Hong Kong'],
  ['Latin', 'Latin America'],
];
export const ALL_WORLD = 'All world';
/** "Europe, UK", or "Europe + 3 more" when there are too many to name. */
export function regionNames(chosen: string[]) {
  const names = regions.filter(([r]) => chosen.includes(r)).map(([, name]) => name);
  if (names.length > 2) return `${names[0]} + ${names.length - 1} more`;
  return names.join(', ') || ALL_WORLD;
}
/** The chosen regions with this one added, or removed when it was among them. */
export const toggleRegion = (chosen: string[], region: string) =>
  chosen.includes(region) ? chosen.filter((r) => r !== region) : [...chosen, region];
export const periods: [string, string][] = [
  ['30', '1M'],
  ['90', '3M'],
  ['180', '6M'],
  ['365', '1Y'],
  ['36500', 'All'],
];
export const popularBrands = [
  'Rolex',
  'Omega',
  'Tudor',
  'Cartier',
  'Patek Philippe',
  'Audemars Piguet',
  'Seiko',
  'Grand Seiko',
  'TAG Heuer',
  'Breitling',
  'IWC',
  'Longines',
];
export const popularSearches = [
  'Rolex Submariner',
  'Omega Speedmaster',
  'Tudor Black Bay',
  'Rolex Datejust 36',
  'Cartier Santos',
  'Seiko Prospex',
];

/** A list of texts saved in this browser; anything else found under the key counts as empty. */
export function readSavedList(key: string): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(saved) ? saved.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
/** Saved preferences, with the default for each one that is missing or no longer offered. */
export function readPrefs(key: string): Prefs {
  let saved: Partial<Record<keyof Prefs | 'region', unknown>> | null = null;
  try {
    saved = JSON.parse(localStorage.getItem(key) || 'null');
  } catch {}
  const pick = <T extends string>(value: unknown, offered: readonly T[], fallback: T) =>
    offered.find((x) => x === value) ?? fallback;
  return {
    // Until December 2026 it was one region, saved as `region`.
    regions: regions.map(([r]) => r).filter((r) => [saved?.regions ?? saved?.region].flat().includes(r)),
    currency: pick(saved?.currency, currencies, defaultPrefs.currency),
    period: pick(
      saved?.period,
      periods.map(([p]) => p),
      defaultPrefs.period,
    ),
    dialScope: pick(saved?.dialScope, ['all', 'dial'], defaultPrefs.dialScope),
    marketShows: pick(saved?.marketShows, ['median', 'lowest'], defaultPrefs.marketShows),
    storeShows: pick(saved?.storeShows, ['median', 'lowest'], defaultPrefs.storeShows),
    favorites: pick(saved?.favorites, ['stacked', 'spread'], defaultPrefs.favorites),
  };
}

export const today = () => new Date().toISOString().slice(0, 10);
export function periodStart(period: string) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - Number(period));
  return d.toISOString().slice(0, 10);
}

export function parseRoute({ pathname, search }: Pick<Location, 'pathname' | 'search'>): Route {
  const p = new URLSearchParams(search);
  // /?watch= was the address before watches had pages of their own; shared links still use it.
  const watch = pathname.startsWith('/watch/') ? decodeURIComponent(pathname.split('/')[2]) : p.get('watch');
  if (watch) return { view: 'watch', id: watch };
  if (pathname === '/movement') return { view: 'movement' };
  if (pathname !== '/') return { view: 'missing' };
  const view = p.get('view') as View | null;
  if (view && ['favorites', 'brands'].includes(view)) return { view };
  const filters = Object.fromEntries(filterKeys.map((k) => [k, p.get(k) || undefined]));
  return { view: 'home', q: p.get('q') || '', brand: p.get('brand') || '', family: p.get('model') || '', ...filters };
}

export function routeUrl(r: Route) {
  if (r.view === 'watch' && r.id) return `/watch/${encodeURIComponent(r.id)}`;
  if (r.view === 'movement') return '/movement';
  const p = new URLSearchParams();
  if (r.view !== 'home') p.set('view', r.view);
  else {
    if (r.q) p.set('q', r.q);
    if (r.brand) p.set('brand', r.brand);
    if (r.brand && r.family) p.set('model', r.family);
    for (const k of filterKeys) if (r[k]) p.set(k, r[k]);
  }
  const s = p.toString();
  return s ? `/?${s}` : '/';
}

export const fmtDate = (d: string) =>
  new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
