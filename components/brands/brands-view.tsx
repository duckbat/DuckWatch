'use client';
import { useState } from 'react';
import { Search } from 'lucide-react';
import BalanceSpring from '../loader/balance-spring';
import type { Route } from '../state/route';
import type { BrandFacet, LoadState } from '../state/types';
import LoadFailed from '../ui/load-failed';
import { cardShadow, cn, ui } from '../ui/styles';
import { brandsView as s } from './styles';

type Props = { brands: BrandFacet[]; state: LoadState; onRetry: () => void; onNavigate: (r: Route) => void };

export default function BrandsView({ brands, state, onRetry, onNavigate }: Props) {
  const [filter, setFilter] = useState('');
  const shown = brands.filter((b) => b.brand.toLowerCase().includes(filter.trim().toLowerCase()));
  const groups = new Map<string, BrandFacet[]>();
  for (const b of shown) {
    const k = /[a-z]/i.test(b.brand.normalize('NFD').charAt(0))
      ? b.brand.normalize('NFD').charAt(0).toUpperCase()
      : '#';
    groups.set(k, [...(groups.get(k) || []), b]);
  }
  if (state === 'loading') return <BalanceSpring label="Loading brands…" />;
  if (state === 'failed') return <LoadFailed what="brands" onRetry={onRetry} />;
  return (
    <div>
      <div className={s.head}>
        <div>
          <p className={s.eyebrow}>CATALOG</p>
          <h1>All brands</h1>
          <p className={s.subtitle}>
            {brands.length} brands · {brands.reduce((n, b) => n + b.count, 0).toLocaleString('en')} references
          </p>
        </div>
        <label className={cn(s.search, cardShadow)}>
          <Search size={15} />
          <input
            className={s.input}
            placeholder="Filter brands"
            aria-label="Filter brands"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
      </div>
      <div className={s.columns}>
        {[...groups].map(([letter, list]) => (
          <section key={letter} className={s.letter}>
            <h2 className={s.letterName}>{letter}</h2>
            <div>
              {list.map((b) => (
                <button key={b.brand} className={s.brand} onClick={() => onNavigate({ view: 'home', brand: b.brand })}>
                  {b.brand}
                  <small className="text-xs text-muted">{b.count.toLocaleString('en')}</small>
                </button>
              ))}
            </div>
          </section>
        ))}
        {!shown.length && <p className={ui.mutedLine}>No brand matches “{filter}”.</p>}
      </div>
    </div>
  );
}
