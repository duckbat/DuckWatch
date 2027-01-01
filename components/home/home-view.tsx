'use client';
import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { catalog, type Model } from '../../lib/market';
import BalanceSpring from '../loader/balance-spring';
import Movement from '../movement/movement';
import { priceScope, type Prefs } from '../state/prefs';
import { useCardPrices } from '../state/price-cache';
import type { Route } from '../state/route';
import { cn, ui } from '../ui/styles';
import { framesLoaded } from '../watch-card/art-frames';
import { ScrollRow } from '../watch-card/scroll-row';
import { RecentCard } from '../watch-card/watch-card';
import { photosLoaded } from '../watch-card/watch-photo';
import { FloatingEmblems } from './home-cover';
import { homeView as s } from './styles';
import WatchCarousel from './watch-carousel';

// Enough to fill the carousel from edge to edge on a wide screen.
const TRACKED = 12;

/** The most tracked watches, filled from the starter list when there are too few to show the sides. */
function carouselWatches(tracked: Model[]) {
  if (tracked.length >= TRACKED) return tracked.slice(0, TRACKED);
  const seen = new Set(tracked.map((m) => m.id));
  return [...tracked, ...catalog.filter((m) => !seen.has(m.id))].slice(0, TRACKED);
}

type Props = {
  prefs: Prefs;
  onNavigate: (r: Route) => void;
  onSearch: () => void;
  onBrands: () => void;
  recent: Model[];
  onModels: (ms: Model[]) => void;
};

// Kept while the site is open, so coming back to the main page does not load it again.
let lastTracked: Model[] = [];

/** The front page: the search field, recently viewed watches, the most tracked ones, and a movement to take apart. */
export default function HomeView({ prefs, onNavigate, onSearch, onBrands, recent, onModels }: Props) {
  const [tracked, setTracked] = useState<Model[]>(lastTracked);
  const [trackedLoading, setTrackedLoading] = useState(true);
  const scope = priceScope(prefs);
  const { withMarket, pending } = useCardPrices(
    recent.map((m) => m.id),
    scope,
  );
  // The watches with the most market prices found so far; the starter list shows until data exists.
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/catalog?popular=1&limit=${TRACKED}&${scope}`, { signal: controller.signal })
      .then((r) => (r.ok ? (r.json() as Promise<{ items?: Model[] }>) : null))
      .then(async (d) => {
        if (!d?.items?.length) return;
        await photosLoaded(d.items, framesLoaded(TRACKED));
        if (controller.signal.aborted) return;
        lastTracked = d.items;
        setTracked(d.items);
        onModels(d.items);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setTrackedLoading(false);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);
  const open = (m: Model) => onNavigate({ view: 'watch', id: m.id });

  if (trackedLoading && !tracked.length) return <BalanceSpring label="Loading watches…" />;
  const title = tracked.length >= TRACKED ? 'Most tracked watches' : 'Popular references';
  return (
    <div>
      <h1 className="sr-only">Watch market prices</h1>
      <FloatingEmblems>
        {/* Looks like the search field, and opens the search panel the header icon opens. */}
        <button type="button" data-home-search="" className={s.search} aria-haspopup="dialog" onClick={onSearch}>
          <Search size={17} strokeWidth={1.5} className="shrink-0" aria-hidden />
          <span className="truncate">Search by brand, model or reference</span>
        </button>
      </FloatingEmblems>
      {recent.length > 0 && (
        <section className="mb-11">
          <div className={ui.sectionHead}>
            <h2>Recently viewed</h2>
          </div>
          <ScrollRow label="Recently viewed">
            {recent.slice(0, 12).map((m) => (
              <RecentCard key={m.id} model={withMarket(m)} pricing={pending.has(m.id)} onOpen={() => open(m)} />
            ))}
          </ScrollRow>
        </section>
      )}

      <section className="mb-11">
        <div className={ui.sectionHead}>
          <h2>{title}</h2>
          <button
            type="button"
            className={cn(ui.textBtn, 'ml-auto shrink-0')}
            aria-haspopup="dialog"
            onClick={onBrands}
          >
            View all brands
          </button>
        </div>
        <WatchCarousel label={title} models={carouselWatches(tracked)} onOpen={open} />
      </section>
      <Movement onOpen={(from) => onNavigate({ view: 'movement', from })} />
    </div>
  );
}
