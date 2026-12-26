'use client';
import { useState } from 'react';
import { Search } from 'lucide-react';
import BalanceSpring from './balance-spring';
import LoadFailed from './load-failed';
import type { BrandFacet, LoadState, Route } from './shared';
import { ui } from './ui';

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
      <div className={ui.accountHead}>
        <div>
          <p className={ui.eyebrow}>CATALOG</p>
          <h1>All brands</h1>
          <p className={ui.headSubtitle}>
            {brands.length} brands · {brands.reduce((n, b) => n + b.count, 0).toLocaleString('en')} references
          </p>
        </div>
        <label className="flex items-center gap-2 rounded-[10px] border border-line bg-white px-3 text-muted">
          <Search size={15} />
          <input
            className="rounded-none border-0 bg-transparent px-0 py-2.5 text-[14px] outline-none"
            placeholder="Filter brands"
            aria-label="Filter brands"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
      </div>
      <div className="columns-[4_240px] gap-x-7">
        {[...groups].map(([letter, list]) => (
          <section key={letter} className="mb-[22px] break-inside-avoid">
            <h2 className="mb-1.5 border-b border-line pb-1.5 text-[19px] text-accent-text">{letter}</h2>
            <div>
              {list.map((b) => (
                <button
                  key={b.brand}
                  className="flex w-full justify-between rounded-md px-1 py-1.5 text-left text-[14px] hover:bg-accent-soft hover:text-accent-text"
                  onClick={() => onNavigate({ view: 'home', brand: b.brand })}
                >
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
