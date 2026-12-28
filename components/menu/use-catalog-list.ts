'use client';
import { useEffect, useState } from 'react';

/** Loads a catalog list and, with `pictures`, what it shows: null while loading, 'error' when it failed. */
export function useCatalogList<T>(url: string, field: 'models' | 'items', pictures: (list: T[]) => Promise<unknown>) {
  const [state, setState] = useState<{ url: string; list: T[] | 'error' } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then((r) =>
        r.ok ? (r.json() as Promise<Record<string, T[] | undefined>>) : Promise.reject(new Error(String(r.status))),
      )
      .then(async (d) => {
        const list = d[field] || [];
        await pictures(list);
        if (!controller.signal.aborted) setState({ url, list });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ url, list: 'error' });
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);
  return state?.url === url ? state.list : null;
}
