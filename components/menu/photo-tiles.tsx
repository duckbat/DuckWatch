import type { ReactNode } from 'react';
import type { Model } from '../../lib/market';
import BalanceSpring from '../loader/balance-spring';
import { cardShadow, cn } from '../ui/styles';
import WatchPhoto from '../watch-card/watch-photo';
import { photoTiles as s } from './styles';

export function PhotoTile({ model, label, onClick }: { model: Model; label: string; onClick: () => void }) {
  return (
    <button type="button" className={cn(s.tile, cardShadow)} onClick={onClick}>
      <WatchPhoto model={model} credit={false} fit className={s.photo} placeholderClassName="top-3 bottom-12" />
      <span className={s.label}>{label}</span>
    </button>
  );
}

type PhotoTilesProps<T> = {
  list: T[] | 'error' | null;
  className?: string;
  children: (item: T, i: number) => ReactNode;
};

export function PhotoTiles<T>({ list, className, children }: PhotoTilesProps<T>) {
  if (list === 'error') return <p className="text-[13px] text-danger">Could not load this list. Please try again.</p>;
  if (!list) return <BalanceSpring />;
  return <div className={cn(s.grid, className)}>{list.map(children)}</div>;
}
