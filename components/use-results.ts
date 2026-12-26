'use client';
import { useCallback, useEffect, useState } from 'react';
import type { Model } from '../lib/market';
import { photosLoaded } from './watch-photo';

type Batch = { items: Model[]; total: number; pages: number; filters: { dials: string[]; materials: string[] } };
type Results = Batch & { query: string; page: number };

// Kept while the site is open, so going back from a watch returns to the same place in the list.
let lastResults: Results | null = null;

/** Whether two queries differ only in their filters. */
function sameSearch(a: string, b: string) {
  const [x, y] = [new URLSearchParams(a), new URLSearchParams(b)];
  return ['q', 'brand', 'family'].every((k) => x.get(k) === y.get(k));
}

/** Search results, loaded one batch at a time. `query` is the catalog query string, or null for no search. */
export function useResults(query: string | null, onModels: (ms: Model[]) => void) {
  const [latest, setLatest] = useState(lastResults);
  const [wanted, setWanted] = useState({ query: lastResults?.query, page: lastResults?.page ?? 1 });
  const [failedQuery, setFailedQuery] = useState<string | null>(null);
  const failed = query !== null && failedQuery === query;
  const loaded = latest && latest.query === query ? latest.page : 0;
  // Batches load in order, also when coming back to a search whose results were replaced by another one's.
  const page = wanted.query === query ? Math.min(wanted.page, loaded + 1) : 1;

  useEffect(() => {
    if (query === null || failed || loaded >= page) return;
    const controller = new AbortController();
    fetch(`/api/catalog?${query}&page=${page}`, { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        const batch = (await r.json()) as Batch;
        // The wheel stays until the whole batch can appear at once.
        await photosLoaded(batch.items);
        if (controller.signal.aborted) return;
        const before = page > 1 && lastResults?.query === query ? lastResults.items : [];
        // The order can shift between batches when new prices arrive; never show a watch twice.
        const seen = new Set(before.map((m) => m.id));
        lastResults = { ...batch, query, page, items: [...before, ...batch.items.filter((m) => !seen.has(m.id))] };
        setLatest(lastResults);
        onModels(batch.items);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailedQuery(query);
      });
    return () => controller.abort();
  }, [query, page, loaded, failed, onModels]);

  const loadMore = useCallback(() => {
    if (query !== null && loaded) setWanted({ query, page: loaded + 1 });
  }, [query, loaded]);
  return {
    // While new filters load, the earlier results stay visible; another search starts empty.
    results: latest && query !== null && (loaded || (!failed && sameSearch(latest.query, query))) ? latest : null,
    loading: query !== null && !failed && loaded < page,
    failed,
    retry: () => setFailedQuery(null),
    more: Boolean(latest && loaded && loaded < latest.pages),
    loadMore,
  };
}
