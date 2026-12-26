'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { catalog, money, type Model } from '../lib/market';
import { splitName } from '../lib/watch-name';
import BalanceSpring, { LoaderPreview } from './balance-spring';
import { FloatingEmblems } from './home-cover';
import WatchPhoto, { photosLoaded } from './watch-photo';
import { FavoriteButton } from './favorites';
import LoadFailed from './load-failed';
import { useCardPrices } from './price-cache';
import ResultFilter from './result-filter';
import { filterKeys, type Prefs, type ResultFilters, type Route } from './shared';
import { cn, ui } from './ui';
import { useResults } from './use-results';

// See-through like the header, a little whiter to stay readable over a dark watch.
const scrollBtn =
  'absolute top-[75px] z-2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/75 text-ink shadow-[0_2px_10px_#25242014] backdrop-blur-xl backdrop-saturate-150 hover:text-accent-text max-[760px]:hidden';
const photoTile = 'relative block self-stretch overflow-hidden rounded-xl bg-[#f3f2f1]';
const watchImage =
  'absolute inset-0 m-auto w-[80%] max-w-none object-contain p-0 transition-transform duration-300 group-hover:scale-[1.04] motion-reduce:transition-none';
const focusRing =
  'rounded-xl focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent-strong';

// Most tracked watches always fill two rows: 4, 3 or 2 to a row, the rest hidden on narrower screens.
const TRACKED = 8;
const twoRows = cn(
  ui.tileGrid,
  'grid-cols-4 max-[1000px]:grid-cols-3 max-[760px]:grid-cols-2',
  'max-[1000px]:[&>:nth-child(n+7)]:hidden max-[760px]:[&>:nth-child(n+5)]:hidden',
);

type Props = {
  route: Route;
  prefs: Prefs;
  onNavigate: (r: Route) => void;
  onSearch: () => void;
  onBrands: () => void;
  recent: Model[];
  onModels: (ms: Model[]) => void;
};

type WatchCardProps = { model: Model; pricing?: boolean; onOpen: () => void };

export function WatchCard({ model, pricing, onOpen }: WatchCardProps) {
  const { title, detail } = splitName(model);
  return (
    <article className="relative flex min-w-0 flex-col">
      <button
        className={cn('group flex w-full flex-1 flex-col p-0 text-left text-inherit', focusRing)}
        onClick={onOpen}
      >
        <div className={cn(photoTile, 'h-[270px] max-[760px]:h-[200px]')}>
          <WatchPhoto
            key={model.imageUrl || model.id}
            model={model}
            fit
            className={cn(watchImage, 'h-[80%]')}
            creditClassName="bottom-2 left-2.5"
          />
          {model.variants && model.variants > 1 ? (
            <span className="absolute right-2.5 bottom-1.5 text-[11px] text-ink-2">{model.variants} variants</span>
          ) : null}
        </div>
        <div className="flex flex-1 flex-col self-stretch px-1 pt-3">
          <span className="truncate text-[11px] font-semibold tracking-[1.2px] text-muted uppercase">
            {model.brand}
          </span>
          <h3 className="mt-1 mb-0.5 line-clamp-2 text-[15px] leading-[1.35] font-semibold">{title}</h3>
          {detail && <p className="m-0 truncate text-[13px] leading-normal text-ink-2">{detail}</p>}
          <p className="m-0 truncate text-xs leading-normal text-muted">
            Ref. {model.reference}
            {model.nickname && ` · ${model.nickname}`}
          </p>
          <div className="mt-auto flex items-baseline justify-between gap-2 pt-2.5 [&_small]:text-[11px] [&_small]:whitespace-nowrap [&_small]:text-muted [&_strong]:text-[17px]">
            {pricing && !model.market ? (
              <>
                <span className={ui.skeletonLine} style={{ width: 92, height: 18 }} aria-label="Loading price" />
                <span className={cn(ui.skeletonLine, 'self-center')} style={{ width: 60, height: 10 }} />
              </>
            ) : model.market ? (
              <>
                <strong>{money(model.market.price, model.market.currency)}</strong>
                <small>
                  {model.market.count} <span className="max-[760px]:hidden">market </span>
                  {model.market.count === 1 ? 'price' : 'prices'}
                </small>
              </>
            ) : (
              <span className="inline-flex items-center gap-1 text-[13px] font-medium text-ink">
                See market price <ArrowRight size={13} />
              </span>
            )}
          </div>
        </div>
      </button>
      <FavoriteButton modelId={model.id} />
    </article>
  );
}

/** A small card for watches the visitor already knows: photo, name and price. */
function RecentCard({ model, pricing, onOpen }: WatchCardProps) {
  return (
    <button className={cn('group block w-full min-w-0 p-0 text-left text-inherit', focusRing)} onClick={onOpen}>
      <div className={cn(photoTile, 'h-[150px] max-[760px]:h-[130px]')}>
        <WatchPhoto
          key={model.imageUrl || model.id}
          model={model}
          fit
          className={cn(watchImage, 'h-[74%]')}
          creditClassName="bottom-1.5"
        />
      </div>
      <h3 className="mt-2 mb-0 truncate px-0.5 text-[13px] leading-normal font-semibold">{splitName(model).title}</h3>
      <p className="m-0 truncate px-0.5 text-[13px] leading-normal text-ink-2">
        {pricing && !model.market ? (
          <span className={ui.skeletonLine} style={{ width: 64, height: 12 }} aria-label="Loading price" />
        ) : model.market ? (
          money(model.market.price, model.market.currency)
        ) : (
          model.brand
        )}
      </p>
    </button>
  );
}

/** A horizontal row of small cards. It scrolls by touch and trackpad; a button shows only when that side has more. */
function ScrollRow({ label, children }: { label: string; children: React.ReactNode }) {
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
  const by = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <div className="relative">
      {more.left && (
        <button className={cn(scrollBtn, 'left-2.5')} aria-label={`Scroll ${label} left`} onClick={() => by(-1)}>
          <ChevronLeft size={20} />
        </button>
      )}
      <div
        className={cn(
          ui.tileRow,
          'snap-x snap-mandatory auto-cols-[150px] gap-3 scroll-smooth pt-1 [scrollbar-width:none] *:snap-start max-[760px]:auto-cols-[124px] max-[760px]:gap-2.5 [&::-webkit-scrollbar]:hidden',
        )}
        ref={ref}
        onScroll={update}
        role="list"
        aria-label={label}
      >
        {children}
      </div>
      {more.right && (
        <button className={cn(scrollBtn, 'right-2.5')} aria-label={`Scroll ${label} right`} onClick={() => by(1)}>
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
  const query = new URLSearchParams({ q, brand, family, currency: prefs.currency });
  for (const k of filterKeys) if (filters[k]) query.set(k, filters[k]);
  const { results, loading, failed, retry, more, loadMore } = useResults(searching ? query.toString() : null, onModels);
  const { withMarket, pending } = useCardPrices(searching ? [] : recent.map((m) => m.id), prefs.currency);
  // The watches with the most market prices found so far; the starter list shows until data exists.
  useEffect(() => {
    if (searching) return;
    const controller = new AbortController();
    fetch(`/api/catalog?${new URLSearchParams({ popular: '1', limit: String(TRACKED), currency: prefs.currency })}`, {
      signal: controller.signal,
    })
      .then((r) => (r.ok ? (r.json() as Promise<{ items?: Model[] }>) : null))
      .then(async (d) => {
        if (!d?.items?.length) return;
        await photosLoaded(d.items);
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
  }, [searching, prefs.currency]);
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
              className="relative flex h-12 w-full max-w-[520px] items-center gap-3 rounded-xl border border-white/70 bg-white/45 px-5 text-left text-[16px] font-light text-ink-2 shadow-[0_14px_28px_-10px_rgb(31_30_27/0.28)] backdrop-blur-xl backdrop-saturate-150 transition-colors hover:bg-white/65 max-[1000px]:max-w-[360px] max-[760px]:max-w-none"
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
            <div className={twoRows}>
              {(tracked.length ? tracked : catalog.slice(0, TRACKED)).map((m) => (
                <WatchCard key={m.id} model={m} onOpen={() => open(m)} />
              ))}
            </div>
          </section>
          <LoaderPreview />
        </>
      )}
    </div>
  );
}
