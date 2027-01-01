'use client';
import { useState, type ReactNode } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { money, type Model } from '../../lib/market';
import DialDab, { dialColor, DialStroke } from '../paint/dial-dab';
import type { Prefs } from '../state/prefs';
import { cardShadow, cn, ui } from '../ui/styles';
import Unfold from '../ui/unfold';
import WatchPhoto from '../watch-card/watch-photo';
import { variantPicker as s } from './styles';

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
      <button type="button" className={s.option} aria-pressed={selected} onClick={onChoose}>
        {/* No colored row: the photos let it through, and steel would look like gold. */}
        {selected && <DialStroke colors={colors} className={s.stroke} />}
        <span className={s.thumb}>{picture}</span>
        <span className="min-w-0 flex-1">
          <strong className={s.name}>{title}</strong>
          <span className={s.detail}>{details}</span>
        </span>
        {!prices ? (
          <span className={ui.skeletonLine} style={{ width: 60 }} />
        ) : (
          <span className={s.prices}>
            {prices.used === null ? 'No used prices' : <span className={s.price}>{money(prices.used, currency)}</span>}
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
  const choose = (v: Model | 'all') => {
    onChoose(v === 'all' ? 'all' : 'dial', v === 'all' ? current : v);
    onOpen(false);
  };

  return (
    <div className={cn(s.picker, cardShadow)}>
      <button
        type="button"
        className={s.current}
        aria-expanded={Boolean(open)}
        aria-controls="variants"
        onClick={() => onOpen(!open)}
      >
        <span className={s.currentThumb}>
          {all ? (
            <DialDabs variants={variants} className="size-11 max-[760px]:size-8" />
          ) : (
            <WatchPhoto key={listed.id} model={listed} credit={false} className={s.photo} />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className={s.currentHint}>Prices for</span>
          <strong className={s.currentName}>
            {all ? `All ${variants.length} variants` : listed.label || listed.reference}
          </strong>
        </span>
        <span className={s.changeHint}>
          Change <ChevronDown size={16} className={cn(s.chevron, open && 'rotate-180')} aria-hidden />
        </span>
      </button>
      <Unfold id="variants" open={Boolean(open)} className={s.unfold}>
        {open !== null && (
          <>
            {variants.length > MANY && (
              <label className={s.search}>
                <Search size={15} className="shrink-0" aria-hidden />
                <input
                  className={s.input}
                  type="search"
                  aria-label="Search variants"
                  placeholder="Colour, bracelet or nickname"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
            )}
            <p className={s.count}>Median used price, {priceNote}</p>
            {/* The room on the left lets the stroke of the selected one cross the edge of the card. */}
            <ul className={s.list} aria-label="Variants">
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
                  picture={<WatchPhoto model={v} credit={false} className={s.photo} />}
                  title={v.label || v.reference}
                  details={[v.nickname && `“${v.nickname}”`, v.label && v.reference].filter(Boolean).join(' · ')}
                />
              ))}
            </ul>
            {found.length === 0 && <p className={s.none}>No variant matches this search.</p>}
          </>
        )}
      </Unfold>
    </div>
  );
}
