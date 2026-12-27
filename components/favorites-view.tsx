'use client';
import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Model } from '../lib/market';
import { artFrames } from './art-frames';
import BalanceSpring from './balance-spring';
import { FavoritesContext } from './favorites';
import { WatchCard } from './home-view';
import { useCardPrices } from './price-cache';
import LoadFailed from './load-failed';
import { pickUp } from './restack';
import { priceScope, type LoadState, type Prefs, type Route } from './shared';
import StackIcon from './stack-icon';
import { cn, ui } from './ui';
import WatchStack from './watch-stack';

type Props = {
  models: Record<string, Model>;
  state: LoadState;
  onRetry: () => void;
  prefs: Prefs;
  onPrefs: (p: Prefs) => void;
  onNavigate: (r: Route) => void;
};

const FIRST_BRAND = 'Rolex';

export default function FavoritesView({ models, state, onRetry, prefs, onPrefs, onNavigate }: Props) {
  const ids = useContext(FavoritesContext)?.ids || [];
  const { withMarket, pending } = useCardPrices(ids, priceScope(prefs));
  const missing = ids.some((id) => !models[id]);
  const title = useRef<HTMLHeadingElement>(null);
  const count = useRef(ids.length);
  useEffect(() => {
    // The focused heart went away with its card.
    if (ids.length < count.current && document.activeElement === document.body)
      title.current?.focus({ preventScroll: true });
    count.current = ids.length;
  }, [ids.length]);
  const stacked = prefs.favorites === 'stacked';
  const cards = useRef<HTMLDivElement>(null);
  const putDown = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    putDown.current?.();
    putDown.current = null;
  }, [stacked]);
  const [room, setRoom] = useState({ width: 0, phone: false });
  const measure = useCallback((page: HTMLDivElement | null) => {
    if (!page) return;
    const update = () => setRoom({ width: page.clientWidth, phone: innerWidth < 760 });
    // At once, before anything is shown.
    update();
    const observer = new ResizeObserver(update);
    observer.observe(page);
    return () => observer.disconnect();
  }, []);
  if (state === 'loading' && ids.length && !ids.some((id) => models[id]))
    return <BalanceSpring label="Loading favourites…" />;
  const loaded = ids.flatMap((id) => models[id] || []);
  // The brand with the newest favourite comes first, after Rolex.
  const brands = [...new Set([FIRST_BRAND, ...loaded.map((m) => m.brand)])];
  const watches = brands
    .flatMap((brand) => loaded.filter((m) => m.brand === brand))
    .map((m, i) => ({
      id: m.id,
      brand: m.brand,
      card: (
        <WatchCard
          model={withMarket(m)}
          pricing={pending.has(m.id)}
          // In the order shown, so a frame comes back only after all the others.
          frame={artFrames[(loaded.length - 1 - i) % artFrames.length]}
          onOpen={() => onNavigate({ view: 'watch', id: m.id })}
        />
      ),
    }));
  const gap = room.phone ? 24 : 40;
  const width = room.phone ? (room.width - gap) / 2 : 240;
  const inOneRow = watches.length <= Math.floor((room.width + gap) / (width + gap));
  return (
    <div ref={measure}>
      <div className="mt-3 mb-[18px] flex items-baseline justify-between gap-5">
        <h1 ref={title} tabIndex={-1} className="m-0 outline-none">
          Favourites
        </h1>
        {!inOneRow && (
          <button
            type="button"
            className={cn(ui.button, '-mr-3 gap-3')}
            onClick={() => {
              putDown.current = pickUp(cards.current!);
              onPrefs({ ...prefs, favorites: stacked ? 'spread' : 'stacked' });
            }}
          >
            {stacked ? 'Unstack' : 'Stack'}
            {/* After the word, so it stays in place when the word changes. */}
            <StackIcon stacked={!stacked} />
          </button>
        )}
      </div>
      {state === 'failed' && missing && <LoadFailed what="favourites" onRetry={onRetry} />}
      <div ref={cards}>
        {ids.length && (inOneRow || !stacked) ? (
          <div
            className="mt-8 grid gap-10 max-[760px]:gap-6"
            style={{ gridTemplateColumns: `repeat(auto-fill, ${width}px)` }}
          >
            {watches.map(({ id, card }) => (
              // Turns around the same point as in a pile.
              <div key={id} data-watch={id} className="relative min-w-0 origin-[50%_36%]">
                {card}
              </div>
            ))}
          </div>
        ) : ids.length ? (
          brands.map((brand) => {
            const ofBrand = watches.filter((w) => w.brand === brand);
            return (
              ofBrand.length > 0 && (
                <WatchStack key={brand} title={brand} watches={ofBrand} row={room.width} width={width} gap={gap} />
              )
            );
          })
        ) : (
          <div className={ui.empty}>
            <img src="/duck-love.svg" width={176} height={163} alt="" className="mb-4 h-auto w-44 max-[760px]:w-36" />
            <h3>No favourites yet</h3>
            <button className={ui.button} onClick={() => onNavigate({ view: 'home' })}>
              Browse watches
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
