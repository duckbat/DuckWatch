'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import { readSavedList, save } from '../state/storage';
import { cn } from '../ui/styles';
import { favoriteButton as s } from './styles';

const KEY = 'duckwatch:favorites';

type Favorites = { ids: string[]; toggle: (modelId: string) => void };

/** Favourite watch IDs, newest first. They live only in this browser. */
export function useSavedFavorites(): Favorites {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the server renders none, so the first render must too
    setIds(readSavedList(KEY));
    // Another open tab changed them.
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY || e.key === null) setIds(readSavedList(KEY));
    };
    addEventListener('storage', onStorage);
    return () => removeEventListener('storage', onStorage);
  }, []);
  const toggle = useCallback((modelId: string) => {
    setIds((prev) => {
      const next = prev.includes(modelId) ? prev.filter((id) => id !== modelId) : [modelId, ...prev];
      save(KEY, next);
      return next;
    });
  }, []);
  return { ids, toggle };
}

export const FavoritesContext = createContext<Favorites | null>(null);

/** The heart on a watch card; `className` places it elsewhere. */
export function FavoriteButton({ modelId, className }: { modelId: string; className?: string }) {
  const favorites = useContext(FavoritesContext);
  if (!favorites) return null;
  const on = favorites.ids.includes(modelId);
  const text = on ? 'Remove from favourites' : 'Add to favourites';
  return (
    <button
      type="button"
      className={cn(s.button, className)}
      aria-pressed={on}
      aria-label={text}
      title={text}
      onClick={() => favorites.toggle(modelId)}
    >
      <Heart size={20} strokeWidth={1.7} fill={on ? 'currentColor' : 'none'} aria-hidden />
    </button>
  );
}
