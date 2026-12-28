import { currencies } from '../../lib/market';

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
