'use client';
import { useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import type { BrandFacet } from '../state/types';
import { cn } from '../ui/styles';
import { brandsPane as s, menuPane } from './styles';

const popularBrands = [
  'Rolex',
  'Omega',
  'Tudor',
  'Cartier',
  'Patek Philippe',
  'Audemars Piguet',
  'Seiko',
  'Grand Seiko',
  'TAG Heuer',
  'Breitling',
  'IWC',
  'Longines',
];

/** The menu's "Brands and models": pick a brand, then one of its model lines. */
export function BrandsPane({ brands, onBrand }: { brands: BrandFacet[]; onBrand: (brand: string) => void }) {
  const [filter, setFilter] = useState('');
  const q = filter.trim().toLowerCase();
  const popular = popularBrands.filter((b) => brands.some((x) => x.brand === b));
  const shown = brands.filter((b) => b.brand.toLowerCase().includes(q));
  const item = (brand: string) => (
    <li key={brand}>
      <button type="button" className={s.brand} onClick={() => onBrand(brand)}>
        {brand}
        <ChevronRight size={15} className="shrink-0 text-muted" aria-hidden />
      </button>
    </li>
  );
  return (
    <>
      <label className={s.search} data-menu-search="">
        <Search size={15} aria-hidden />
        <input
          className={s.input}
          placeholder="Find a brand"
          aria-label="Find a brand"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </label>
      {!q && popular.length > 0 && (
        <>
          <h3 className={menuPane.title}>Popular brands</h3>
          <ul className={cn(s.list, 'mb-7')}>{popular.map(item)}</ul>
          <h3 className={menuPane.title}>All {brands.length} brands</h3>
        </>
      )}
      <ul className={s.list}>{shown.map((b) => item(b.brand))}</ul>
      {q && !shown.length && <p className="text-[13px] text-ink-2">No brand matches “{filter.trim()}”.</p>}
    </>
  );
}
