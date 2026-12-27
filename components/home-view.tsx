'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { catalog, money, type Model } from '../lib/market';
import BalanceSpring from './balance-spring';
import { FloatingEmblems } from './home-cover';
import { framesLoaded, type ArtFrame } from './art-frames';
import { photosLoaded } from './watch-photo';
import { FavoriteButton } from './favorites';
import LoadFailed from './load-failed';
import Movement from './movement';
import MuseumLabel from './museum-label';
import { useCardPrices } from './price-cache';
import ResultFilter from './result-filter';
import WatchCanvas from './watch-canvas';
import WatchCarousel from './watch-carousel';
import { filterKeys, priceScope, type Prefs, type ResultFilters, type Route } from './shared';
import { cn, ui } from './ui';
import { useResults } from './use-results';

// See-through like the header, a little whiter to stay readable over a dark watch. At the middle of the canvases.
const scrollBtn =
  'absolute z-2 grid size-11 -translate-y-1/2 place-items-center bg-white/75 text-ink shadow-[0_1px_0_#d3d0c8,0_5px_9px_-3px_rgb(60_44_20/0.3)] backdrop-blur-xl backdrop-saturate-150 hover:text-accent-text max-[760px]:hidden';
const focusRing =
  'rounded-xl focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent-strong';

// Enough to fill the carousel from edge to edge on a wide screen.
const TRACKED = 12;

type Props = {
  route: Route;
  prefs: Prefs;
  onNavigate: (r: Route) => void;
  onSearch: () => void;
  onBrands: () => void;
  recent: Model[];
  onModels: (ms: Model[]) => void;
};

const canvasButton = 'group block w-full min-w-0 self-start p-0 text-left text-inherit';
const canvasLift =
  'transition-transform duration-300 ease-out group-hover:-translate-y-1 motion-reduce:transition-none';

type CardProps = { model: Model; pricing?: boolean; onOpen: () => void };

/** A small canvas for watches the visitor already knows, with a label like a museum's under it. */
function RecentCard({ model, pricing, onOpen }: CardProps) {
  return (
    <button className={cn(canvasButton, focusRing)} onClick={onOpen}>
      <WatchCanvas model={model} className={cn(canvasLift, 'h-[168px] max-[760px]:h-[140px]')} />
      <MuseumLabel model={model} small className="mt-4 w-[calc(100%-14px)]">
        {pricing && !model.market ? (
          <span className={ui.skeletonLine} style={{ width: 64, height: 12 }} aria-label="Loading price" />
        ) : model.market ? (
          money(model.market.price, model.market.currency)
        ) : (
          `Ref. ${model.reference}`
        )}
      </MuseumLabel>
    </button>
  );
}

/**
 * A canvas whose label says enough to tell similar watches apart, such as the material.
 * small: for a row, where a watch without a price has a shorter label.
 * frame: hangs it in a picture frame, with the heart next to the label instead of on the frame.
 */
export function WatchCard({ model, pricing, small, frame, onOpen }: CardProps & { small?: boolean; frame?: ArtFrame }) {
  const { market, variants } = model;
  return (
    <article className={cn('relative min-w-0', frame && '@container')}>
      <button className={cn(canvasButton, focusRing)} onClick={onOpen}>
        <WatchCanvas
          model={model}
          frame={frame}
          className={cn(
            canvasLift,
            frame ? 'aspect-[300/364]' : small ? 'h-[224px] max-[760px]:h-[180px]' : 'h-[270px] max-[760px]:h-[200px]',
          )}
        />
        <MuseumLabel
          model={model}
          className={
            frame
              ? 'mt-7 w-[calc(100%-40px)] transition-opacity duration-300 in-data-behind:opacity-0 max-[760px]:mt-5 max-[760px]:w-full max-[760px]:[&>strong]:pr-7'
              : 'mt-4 w-[calc(100%-14px)]'
          }
        >
          <span className="block whitespace-normal *:whitespace-nowrap">
            <span>Ref. {model.reference}</span>
            {model.nickname && (
              <>
                {' '}
                <span>“{model.nickname}”</span>
              </>
            )}
            {variants && variants > 1 ? (
              <>
                {'\u00a0· '}
                <span>{variants} variants</span>
              </>
            ) : null}
          </span>
          {market ? (
            <span className="mt-1 block truncate">
              <strong className="text-[14px] text-ink">{money(market.price, market.currency)}</strong>
              {` · ${market.count} ${market.count === 1 ? 'price' : 'prices'}`}
            </span>
          ) : pricing ? (
            <span
              className={cn(ui.skeletonLine, 'mt-2 block')}
              style={{ width: 92, height: 14 }}
              aria-label="Loading price"
            />
          ) : (
            !small && <span className="mt-1 block font-medium text-ink">See market price</span>
          )}
        </MuseumLabel>
      </button>
      <FavoriteButton
        modelId={model.id}
        // The height of the framed canvas, then the gap above the label.
        className={cn(
          frame &&
            'top-[calc(100cqw*364/300+30px)] -right-2 transition-opacity duration-300 in-data-behind:opacity-0 max-[760px]:top-[calc(100cqw*364/300+15px)] max-[760px]:-right-1',
        )}
      />
    </article>
  );
}

type ScrollRowProps = { label: string; large?: boolean; children: React.ReactNode };

/**
 * A horizontal row of canvases. It scrolls by touch and trackpad; a button shows only when that side has more.
 * large: for WatchCard.
 */
export function ScrollRow({ label, large, children }: ScrollRowProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const update = useCallback(() => {
    const row = ref.current;
    if (!row) return;
    const left = row.scrollLeft > 4;
    const right = row.scrollLeft + row.clientWidth < row.scrollWidth - 4;
    setMore((was) => (was.left === left && was.right === right ? was : { left, right }));
  }, []);
  useEffect(() => {
    update();
    const observer = new ResizeObserver(update);
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [update, children]);
  const button = cn(scrollBtn, large ? 'top-[118px]' : 'top-[90px]');
  const by = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <div className="relative">
      {more.left && (
        <button className={cn(button, 'left-2.5')} aria-label={`Scroll ${label} left`} onClick={() => by(-1)}>
          <ChevronLeft size={20} />
        </button>
      )}
      <div
        className={cn(
          'grid snap-x snap-mandatory grid-flow-col gap-5 overflow-x-auto scroll-smooth pt-1.5 pb-4 [scrollbar-width:none] *:snap-start max-[760px]:gap-3.5 [&::-webkit-scrollbar]:hidden',
          large ? 'auto-cols-[200px] max-[760px]:auto-cols-[160px]' : 'auto-cols-[150px] max-[760px]:auto-cols-[124px]',
        )}
        ref={ref}
        onScroll={update}
        role="list"
        aria-label={label}
      >
        {children}
      </div>
      {more.right && (
        <button className={cn(button, 'right-2.5')} aria-label={`Scroll ${label} right`} onClick={() => by(1)}>
          <ChevronRight size={20} />
        </button>
      )}
    </div>
  );
}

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

// Kept while the site is open, so coming back to the main page does not load it again.
let lastTracked: Model[] = [];

export default function HomeView({ route, prefs, onNavigate, onSearch, onBrands, recent, onModels }: Props) {
  const q = route.q || '';
  const brand = route.brand || '';
  const family = route.family || '';
  const searching = Boolean(q || brand);
  const [tracked, setTracked] = useState<Model[]>(lastTracked);
  const [trackedLoading, setTrackedLoading] = useState(true);

  const { dial, material, min, max } = route;
  const filters: ResultFilters = { dial, material, min, max };
  const filtered = filterKeys.some((k) => filters[k]);
  const scope = priceScope(prefs);
  const query = new URLSearchParams(scope);
  for (const [k, v] of Object.entries({ q, brand, family })) query.set(k, v);
  for (const k of filterKeys) if (filters[k]) query.set(k, filters[k]);
  const { results, loading, failed, retry, more, loadMore } = useResults(searching ? query.toString() : null, onModels);
  const { withMarket, pending } = useCardPrices(searching ? [] : recent.map((m) => m.id), scope);
  // The watches with the most market prices found so far; the starter list shows until data exists.
  useEffect(() => {
    if (searching) return;
    const controller = new AbortController();
    fetch(`/api/catalog?popular=1&limit=${TRACKED}&${scope}`, {
      signal: controller.signal,
    })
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
  }, [searching, scope]);
  const open = (m: Model) => onNavigate({ view: 'watch', id: m.id });

  if (!searching && trackedLoading && !tracked.length) return <BalanceSpring label="Loading watches…" />;
  return (
    <div>
      {searching ? (
        <>
          <h1 className="mt-2 mb-6 text-center max-[760px]:text-[26px]">{q ? `“${q}”` : `${brand} ${family}`}</h1>
          <section aria-label="Search results">
            <div className="relative mb-3 flex items-center justify-between gap-3">
              <p className="m-0 text-[14px] whitespace-nowrap text-ink-2" aria-live="polite">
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
                <div className={cn(ui.tileGrid, loading && !more && 'opacity-55')}>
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
        </>
      ) : (
        <>
          <h1 className="sr-only">Watch market prices</h1>
          <FloatingEmblems>
            {/* Looks like the search field, and opens the search panel the header icon opens. */}
            <button
              type="button"
              className="relative flex h-12 w-full max-w-[520px] items-center gap-3 rounded-full border border-white/70 bg-white/45 px-5 text-left text-[16px] font-light text-ink-2 shadow-[0_14px_28px_-10px_rgb(31_30_27/0.28)] backdrop-blur-xl backdrop-saturate-150 transition-colors hover:bg-white/65 max-[1000px]:max-w-[360px] max-[760px]:max-w-none"
              aria-haspopup="dialog"
              onClick={onSearch}
            >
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
              <h2>{tracked.length ? 'Most tracked watches' : 'Popular references'}</h2>
              <button
                type="button"
                className={cn(ui.textBtn, 'ml-auto shrink-0')}
                aria-haspopup="dialog"
                onClick={onBrands}
              >
                View all brands
              </button>
            </div>
            <WatchCarousel
              label={tracked.length ? 'Most tracked watches' : 'Popular references'}
              models={tracked.length ? tracked : catalog.slice(0, TRACKED)}
              onOpen={open}
            />
          </section>
          <Movement onOpen={(from) => onNavigate({ view: 'movement', from })} />
        </>
      )}
    </div>
  );
}
