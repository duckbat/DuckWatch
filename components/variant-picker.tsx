'use client';
import { useState, type ReactNode } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { money, type Model } from '../lib/market';
import DialDab, { dialColor, DialStroke } from './dial-dab';
import type { Prefs } from './shared';
import { cardShadow, cn, ui } from './ui';
import Unfold from './unfold';
import WatchPhoto from './watch-photo';

/** With more variants than this there is a search field. */
const MANY = 8;

/** The dial colours of the variants, each once and four at most. */
const dialColors = (variants: Model[]) => [...new Set(variants.map((v) => dialColor(v.dial)))].slice(0, 4);

function DialDabs({ variants, className }: { variants: Model[]; className?: string }) {
  const colors = dialColors(variants);
  return (
    <span className={cn('grid', colors.length > 1 && 'grid-cols-2', className)} aria-hidden>
      {colors.map((color) => (
        <DialDab key={color} color={color} className="size-full" />
      ))}
    </span>
  );
}

export type VariantPrices = { used: number | null; fresh: number | null };

type OptionProps = {
  picture: ReactNode;
  title: string;
  details: string;
  selected: boolean;
  /** The paint of the stroke that marks the selected one. */
  colors: string[];
  /** Missing while prices load. */
  prices?: VariantPrices;
  currency: string;
  onChoose: () => void;
};

function Option({ picture, title, details, selected, colors, prices, currency, onChoose }: OptionProps) {
  return (
    <li className="border-t border-line-2">
      <button
        type="button"
        className="relative flex w-full items-center gap-3.5 px-4 py-2 text-left hover:bg-[#faf9f6] focus-visible:-outline-offset-2"
        aria-pressed={selected}
        onClick={onChoose}
      >
        {/* No colored row: the photos let it through, and steel would look like gold. */}
        {selected && (
          <DialStroke
            colors={colors}
            className="absolute inset-y-0 -left-[21px] my-auto h-[22px] w-[38px] max-[760px]:-left-4 max-[760px]:h-[18px] max-[760px]:w-[31px]"
          />
        )}
        <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden">{picture}</span>
        <span className="min-w-0 flex-1">
          <strong className="block text-[14px] leading-[1.3] font-semibold">{title}</strong>
          <span className="block text-xs leading-[1.45] text-ink-2">{details}</span>
        </span>
        {!prices ? (
          <span className={ui.skeletonLine} style={{ width: 60 }} />
        ) : (
          <span className="shrink-0 text-right text-xs leading-[1.45] text-ink-2 tabular-nums">
            {prices.used === null ? (
              'No used prices'
            ) : (
              <span className="block text-[15px] leading-[1.3] font-semibold text-ink">
                {money(prices.used, currency)}
              </span>
            )}
            {prices.fresh !== null && <span className="block">New {money(prices.fresh, currency)}</span>}
          </span>
        )}
      </button>
    </li>
  );
}
type Props = {
  variants: Model[];
  /** The variant whose page this is. */
  current: Model;
  /** The prices cover all variants, not only the current one. */
  all: boolean;
  /** What the prices in the list are, such as "past year". */
  priceNote: string;
  currency: string;
  /** By variant, and for 'all'. null: still loading. */
  prices: Record<string, VariantPrices> | null;
  /** null: not opened yet, so the photos in the list are not needed yet. */
  open: boolean | null;
  onOpen: (open: boolean) => void;
  onChoose: (scope: Prefs['dialScope'], v: Model) => void;
};

/** Says which variants the prices on the page cover, and opens to the list of them to change that. */
export default function VariantPicker({
  variants,
  current,
  all,
  priceNote,
  currency,
  prices,
  open,
  onOpen,
  onChoose,
}: Props) {
  const [query, setQuery] = useState('');
  const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  const found = variants.filter((v) =>
    terms.every((term) => `${v.label} ${v.reference} ${v.nickname || ''}`.toLocaleLowerCase().includes(term)),
  );
  const listed = variants.find((v) => v.id === current.id) || current;

  const option = (v: Model | 'all') => ({
    selected: v === 'all' ? all : !all && v.id === current.id,
    colors: dialColors(v === 'all' ? variants : [v]),
    prices: prices?.[v === 'all' ? 'all' : v.id],
    currency,
  });
  const choose = (v: Model | 'all') => onChoose(v === 'all' ? 'all' : 'dial', v === 'all' ? current : v);

  return (
    <div className={cn('border border-line bg-white', cardShadow)}>
      <button
        type="button"
        className="flex w-full items-center gap-3.5 px-4 py-3 text-left text-ink"
        aria-expanded={Boolean(open)}
        aria-controls="variants"
        onClick={() => onOpen(!open)}
      >
        <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden">
          {all ? (
            <DialDabs variants={variants} className="size-11" />
          ) : (
            <WatchPhoto key={listed.id} model={listed} credit={false} className="absolute inset-0 p-0" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] text-ink-2">Prices for</span>
          <strong className="line-clamp-2 text-[17px] leading-[1.25] font-semibold">
            {all ? `All ${variants.length} variants` : listed.label || listed.reference}
          </strong>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-[14px] font-medium">
          Change{' '}
          <ChevronDown
            size={16}
            className={cn('transition-transform duration-500 motion-reduce:transition-none', open && 'rotate-180')}
            aria-hidden
          />
        </span>
      </button>
      <Unfold id="variants" open={Boolean(open)}>
        {open !== null && (
          <>
            {variants.length > MANY && (
              <label className="mx-4 mt-1 mb-3 flex items-center gap-2 rounded-full border border-line px-3.5 text-muted focus-within:border-ink-2">
                <Search size={15} className="shrink-0" aria-hidden />
                <input
                  className="h-10 w-full min-w-0 border-0 bg-transparent p-0 text-[14px] text-ink outline-none max-[760px]:text-[16px] [&::-webkit-search-cancel-button]:grayscale"
                  type="search"
                  aria-label="Search variants"
                  placeholder="Colour, bracelet or nickname"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
            )}
            <p className="m-0 px-4 pb-2 text-right text-xs text-muted">Median used price, {priceNote}</p>
            {/* The room on the left lets the stroke of the selected one cross the edge of the card. */}
            <ul
              className="m-0 -ml-6 max-h-[min(400px,60dvh)] list-none overflow-y-auto p-0 pl-6 [scrollbar-width:thin]"
              aria-label="Variants"
            >
              {!terms.length && (
                <Option
                  {...option('all')}
                  onChoose={() => choose('all')}
                  picture={<DialDabs variants={variants} className="size-11" />}
                  title={`All ${variants.length} variants`}
                  details="Priced together"
                />
              )}
              {found.map((v) => (
                <Option
                  key={v.id}
                  {...option(v)}
                  onChoose={() => choose(v)}
                  picture={<WatchPhoto model={v} credit={false} className="absolute inset-0 p-0" />}
                  title={v.label || v.reference}
                  details={[v.nickname && `“${v.nickname}”`, v.label && v.reference].filter(Boolean).join(' · ')}
                />
              ))}
            </ul>
            {found.length === 0 && (
              <p className="m-0 border-t border-line-2 px-4 py-6 text-center text-[14px] text-ink-2">
                No variant matches this search.
              </p>
            )}
          </>
        )}
      </Unfold>
    </div>
  );
}
