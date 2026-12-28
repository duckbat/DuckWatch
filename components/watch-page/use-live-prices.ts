import { useCallback, useEffect, useRef, useState } from 'react';
import { PAINT_MS } from '../paint/dial-dab';
import type { LiveListing, LiveResult } from '../state/types';

const FOLLOW_UP_MS = 15_000;

/** The listings found for a watch, and whether they are still being fetched. */
export function useLivePrices(modelId: string) {
  const [received, setReceived] = useState<LiveResult | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [shownId, setShownId] = useState(modelId);
  if (shownId !== modelId) {
    setShownId(modelId);
    setReceived(null);
    setState('loading');
    setError('');
  }

  // The server answers at once with the stored archive while it collects newer prices; fetch once more afterwards.
  const followUp = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const request = useRef<AbortController | undefined>(undefined);
  const stop = useCallback(() => {
    request.current?.abort();
    clearTimeout(followUp.current);
  }, []);
  const load = useCallback(() => {
    stop();
    const { signal } = (request.current = new AbortController());
    const url = `/api/market/live?${new URLSearchParams({ modelId })}`;
    return fetch(url, { signal })
      .then(async (r) => {
        // An error page is not JSON.
        const d = (await r.json().catch(() => null)) as (LiveResult & { error?: string }) | null;
        if (!r.ok || !d) throw new Error(d?.error || 'Prices are not available right now.');
        setReceived(d);
        setState('ready');
        if (d.refreshing)
          followUp.current = setTimeout(() => {
            fetch(url, { signal })
              .then((n): Promise<LiveResult | null> | null => (n.ok ? n.json() : null))
              .catch(() => null)
              .then((n: LiveResult | null) =>
                setReceived((shown) => (n || shown) && { ...(n || shown!), refreshing: false }),
              );
          }, FOLLOW_UP_MS);
      })
      .catch((e) => {
        if (signal.aborted) return;
        setError(e instanceof TypeError ? 'Could not reach DuckWatch. Check your connection.' : e.message);
        setState('error');
      });
  }, [modelId, stop]);

  const opened = useRef(modelId);
  useEffect(() => {
    // The server allows only a few price checks a minute, so variants passed over quickly are not asked for.
    const settling = setTimeout(load, opened.current === modelId ? 0 : PAINT_MS / 2);
    opened.current = '';
    return () => {
      clearTimeout(settling);
      stop();
    };
  }, [load, stop, modelId]);

  const retry = () => {
    setState('loading');
    setError('');
    load();
  };
  return { received: shownId === modelId ? received : null, state, error, retry };
}

/** Similar listings of other models. They are not in the first load, and arrive once they are `wanted`. */
export function useOtherSimilar(modelId: string, wanted: boolean) {
  const [found, setFound] = useState<{ modelId: string; listings: LiveListing[] } | null>(null);
  const others = found?.modelId === modelId ? found.listings : null;
  const missing = wanted && !others;
  useEffect(() => {
    if (!missing) return;
    const controller = new AbortController();
    fetch(`/api/market/live?${new URLSearchParams({ modelId, similar: '1' })}`, { signal: controller.signal })
      .then((r) => (r.ok ? (r.json() as Promise<{ listings?: LiveListing[] }>) : { listings: [] }))
      .then((d) => setFound({ modelId, listings: d.listings || [] }))
      .catch(() => undefined);
    return () => controller.abort();
  }, [missing, modelId]);
  return { others, loadingOthers: missing };
}
