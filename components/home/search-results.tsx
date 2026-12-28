'use client';
import { useEffect, useRef } from 'react';
import { Search } from 'lucide-react';
import type { Model } from '../../lib/market';
import BalanceSpring from '../loader/balance-spring';
import { priceScope, type Prefs } from '../state/prefs';
import { filterKeys, type ResultFilters, type Route } from '../state/route';
import LoadFailed from '../ui/load-failed';
import { cn, ui } from '../ui/styles';
import { WatchCard } from '../watch-card/watch-card';
import ResultFilter from './result-filter';
import { searchResults as s } from './styles';
import { useResults } from './use-results';

/** The wheel under the results; reaching it loads the next batch. */
function NextBatch({ onReach }: { onReach: () => void }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && onReach(), { rootMargin: '200px' });
    observer.observe(end.current!);
    return () => observer.disconnect();
  }, [onReach]);
  return (
    <div ref={end}>
      <BalanceSpring label="Loading more watches…" className="min-h-48" />
    </div>
  );
}

type Props = {
  route: Route;
  prefs: Prefs;
  onNavigate: (r: Route) => void;
  onModels: (ms: Model[]) => void;
};

/** The watches found by a search, or those of a brand or one of its model lines. More load while scrolling. */
export default function SearchResults({ route, prefs, onNavigate, onModels }: Props) {
  const { q = '', brand = '', family = '', dial, material, min, max } = route;
  const filters: ResultFilters = { dial, material, min, max };
  const filtered = filterKeys.some((k) => filters[k]);
  const query = new URLSearchParams(priceScope(prefs));
  for (const [k, v] of Object.entries({ q, brand, family })) query.set(k, v);
  for (const k of filterKeys) if (filters[k]) query.set(k, filters[k]);
  const { results, loading, failed, retry, more, loadMore } = useResults(query.toString(), onModels);
  const open = (m: Model) => onNavigate({ view: 'watch', id: m.id });
  return (
    <div>
      <h1 className={s.title}>{q ? `“${q}”` : `${brand} ${family}`}</h1>
      <section aria-label="Search results">
        <div className={s.toolbar}>
          <p className={s.count} aria-live="polite">
            {results && (
              <>
                <strong>{results.total.toLocaleString('en')}</strong> {results.total === 1 ? 'watch' : 'watches'}
              </>
            )}
          </p>
          <ResultFilter
            value={filters}
            onChange={(next) => onNavigate({ ...route, ...next })}
            dials={results?.filters.dials || []}
            materials={results?.filters.materials || []}
            currency={prefs.currency}
          />
        </div>
        {failed && !results ? (
          <LoadFailed onRetry={retry} />
        ) : loading && !results ? (
          <BalanceSpring label="Finding watches…" />
        ) : results?.items.length ? (
          <>
            <div className={cn(s.grid, loading && !more && 'opacity-55')}>
              {results.items.map((m) => (
                <WatchCard key={m.id} model={m} onOpen={() => open(m)} />
              ))}
            </div>
            {failed ? <LoadFailed onRetry={retry} /> : more && <NextBatch onReach={loadMore} />}
          </>
        ) : (
          <div className={ui.empty}>
            <Search />
            <h3>No watches found</h3>
            <p>
              {filtered
                ? 'Try fewer filters.'
                : 'Try a reference number (like 126610LN), a model line, or another brand.'}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
