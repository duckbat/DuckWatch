import { useEffect, useState } from 'react';
import type { Model } from '../../lib/market';
import type { LoadState } from '../state/types';

/** The other dials and bracelets of the same reference, with their prices. */
export function useVariants(modelId: string, scope: string) {
  const [variants, setVariants] = useState<Model[]>([]);
  const [state, setState] = useState<LoadState>('loading');
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/catalog?${new URLSearchParams({ variants: modelId })}&${scope}`, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<{ items?: Model[] }>;
      })
      .then((d) => {
        setVariants(d.items || []);
        setState('ready');
      })
      .catch(() => {
        // Variants already known stay: only their prices are the old ones.
        if (!controller.signal.aborted) setState((s) => (s === 'ready' ? s : 'failed'));
      });
    return () => controller.abort();
  }, [modelId, scope]);
  return { variants, variantsState: state };
}

/** The first word of a name, and the next one when that is a size: "Submariner", "Datejust 41". */
const modelLine = (name: string) =>
  name
    .split(/[\s/]+/)
    .slice(0, /^\d{2}/.test(name.split(/\s+/)[1] || '') ? 2 : 1)
    .join(' ');

/** Watches of the same line, for the row at the end of the page. */
export function useRelated(model: Model | undefined, scope: string, onModels: (ms: Model[]) => void) {
  const [related, setRelated] = useState<Model[]>([]);
  useEffect(() => {
    if (!model) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ q: modelLine(model.name), brand: model.brand, limit: '9' });
    fetch(`/api/catalog?${query}&${scope}`, { signal: controller.signal })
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
  return related.filter((m) => m.id !== model?.id);
}
