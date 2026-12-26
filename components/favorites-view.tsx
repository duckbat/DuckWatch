'use client';
import { useContext } from 'react';
import { Heart } from 'lucide-react';
import type { Model } from '../lib/market';
import BalanceSpring from './balance-spring';
import { FavoritesContext } from './favorites';
import { WatchCard } from './home-view';
import { useCardPrices } from './price-cache';
import LoadFailed from './load-failed';
import type { LoadState, Prefs, Route } from './shared';
import { ui } from './ui';

type Props = {
  models: Record<string, Model>;
  state: LoadState;
  onRetry: () => void;
  prefs: Prefs;
  onNavigate: (r: Route) => void;
};

export default function FavoritesView({ models, state, onRetry, prefs, onNavigate }: Props) {
  const ids = useContext(FavoritesContext)?.ids || [];
  const { withMarket, pending } = useCardPrices(ids, prefs.currency);
  const missing = ids.some((id) => !models[id]);
  if (state === 'loading' && ids.length && !ids.some((id) => models[id]))
    return <BalanceSpring label="Loading favourites…" />;
  return (
    <div>
      <h1 className="mt-3 mb-[18px]">Favourites</h1>
      {state === 'failed' && missing && <LoadFailed what="favourites" onRetry={onRetry} />}
      {ids.length ? (
        <div className={ui.tileGrid}>
          {ids.map((id) =>
            models[id] ? (
              <WatchCard
                key={id}
                model={withMarket(models[id])}
                pricing={pending.has(id)}
                onOpen={() => onNavigate({ view: 'watch', id })}
              />
            ) : null,
          )}
        </div>
      ) : (
        <div className={ui.empty}>
          <Heart />
          <h3>No favourites yet</h3>
          <p>Tap the heart on any watch to keep it here.</p>
          <button className={ui.button} onClick={() => onNavigate({ view: 'home' })}>
            Browse watches
          </button>
        </div>
      )}
    </div>
  );
}
