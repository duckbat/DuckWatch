'use client';
import { useEffect, useState } from 'react';
import type { Model } from '../lib/market';

/**
 * Card prices remembered in this browser (per watch and currency), so recently viewed and favourite cards show a
 * price straight away and are only refetched once the saved one is older than PRICE_TTL_MS. A watch with no price
 * yet is remembered as null, so it is not asked for again on every visit either. Storage can be unavailable
 * (private windows, blocked site data); everything then simply fetches as before.
 */
export type CardMarket = NonNullable<Model['market']>;

const KEY = 'duckwatch:card-prices';
const MAX_ENTRIES = 300;
export const PRICE_TTL_MS = 6 * 3600_000;

type Store = Record<string, { market: CardMarket | null; at: number }>;
const key = (id: string, currency: string) => `${id}|${currency}`;

function read(): Store {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '{}');
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

function write(store: Store) {
  try {
    const kept = Object.entries(store)
      .sort((a, b) => b[1].at - a[1].at)
      .slice(0, MAX_ENTRIES);
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(kept)));
  } catch {
    /* storage full or blocked: prices are fetched instead */
  }
}

/** Saved prices for these watches, and which of them are missing or older than PRICE_TTL_MS. */
export function cachedPrices(ids: string[], currency: string) {
  const store = read(),
    now = Date.now();
  const prices: Record<string, CardMarket | null> = {};
  const stale: string[] = [];
  for (const id of ids) {
    const saved = store[key(id, currency)];
    if (saved) prices[id] = saved.market;
    if (!saved || now - saved.at > PRICE_TTL_MS) stale.push(id);
  }
  return { prices, stale };
}

export function rememberPrices(prices: Record<string, CardMarket | null>, currency: string) {
  const store = read(),
    now = Date.now();
  for (const [id, market] of Object.entries(prices)) store[key(id, currency)] = { market, at: now };
  write(store);
}

/** Saves the price a watch page showed, so its card in Recently viewed shows the same price later. */
export function RememberPrice({ id, market }: { id: string; market: CardMarket }) {
  const { price, currency, count } = market;
  useEffect(() => rememberPrices({ [id]: { price, currency, count } }, currency), [id, price, currency, count]);
  return null;
}

const IDS_PER_REQUEST = 200;

/** Catalog details for these IDs, with market prices when a currency is given. */
export async function fetchModels(
  ids: string[],
  options: { currency?: string; signal?: AbortSignal } = {},
): Promise<Model[]> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += IDS_PER_REQUEST) chunks.push(ids.slice(i, i + IDS_PER_REQUEST));
  const pages = await Promise.all(
    chunks.map(async (chunk) => {
      const params = new URLSearchParams({ ids: chunk.join(',') });
      if (options.currency) params.set('currency', options.currency);
      const r = await fetch(`/api/catalog?${params}`, { signal: options.signal });
      if (!r.ok) throw new Error(`Catalog request failed (${r.status}).`);
      return ((await r.json()) as { items?: Model[] }).items || [];
    }),
  );
  return pages.flat();
}

/** Card prices for these watches: saved ones at once, missing or old ones fetched and saved for the next visit. */
export function useCardPrices(ids: string[], currency: string) {
  const [market, setMarket] = useState<Record<string, CardMarket | null>>({});
  const [pending, setPending] = useState<Set<string>>(new Set());
  const list = ids.join(',');
  useEffect(() => {
    if (!list) return;
    const { prices, stale } = cachedPrices(list.split(','), currency);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- saved prices are only readable in the browser
    setMarket(prices);
    setPending(new Set(stale));
    if (!stale.length) return;
    const controller = new AbortController();
    fetchModels(stale, { currency, signal: controller.signal })
      .then((items) => {
        const fresh = Object.fromEntries(items.map((m) => [m.id, m.market ?? null]));
        rememberPrices(fresh, currency);
        setMarket((prev) => ({ ...prev, ...fresh }));
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setPending(new Set());
      });
    return () => controller.abort();
  }, [list, currency]);
  const withMarket = (m: Model): Model => (market[m.id] ? { ...m, market: market[m.id]! } : m);
  return { withMarket, pending };
}
