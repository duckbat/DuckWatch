'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { countries, money } from '../lib/market';
import FilterMenu, { CheckOption, filterLegend, PriceRange, type PriceLimits } from './filter-menu';
import { fmtDate, type LiveListing } from './shared';
import { cn, ui } from './ui';
import { NoPhotoIcon } from './watch-photo';

/** places: country codes; none means everywhere. */
export type ListingChoice = PriceLimits & { places: string[] };
export const everyListing: ListingChoice = { places: [] };

const placeName = (code: string) => countries[code] || code;
const inLimits = ({ price }: LiveListing, { min, max }: PriceLimits) =>
  price >= Number(min || 0) && price <= Number(max || Infinity);
export const filtersOn = (c: ListingChoice) => Number(Boolean(c.min || c.max)) + Number(c.places.length > 0);

/** The listings within the chosen prices and places. */
export const chosenListings = (listings: LiveListing[], choice: ListingChoice) =>
  listings.filter((l) => inLimits(l, choice) && (!choice.places.length || choice.places.includes(l.country)));

type FilterProps = {
  listings: LiveListing[];
  value: ListingChoice;
  onChange: (value: ListingChoice) => void;
  currency: string;
};

/** A filter by price and location. */
export function ListingFilter({ listings, value, onChange, currency }: FilterProps) {
  const perPlace = new Map(value.places.map((code) => [code, 0]));
  for (const l of listings) if (inLimits(l, value)) perPlace.set(l.country, (perPlace.get(l.country) || 0) + 1);
  const places = [...perPlace].sort(([a, n], [b, m]) => m - n || placeName(a).localeCompare(placeName(b)));
  const flip = (code: string) =>
    value.places.includes(code) ? value.places.filter((c) => c !== code) : [...value.places, code];
  return (
    <FilterMenu active={filtersOn(value)} panelClassName="w-auto max-[760px]:inset-x-4 min-[761px]:w-[340px]">
      <PriceRange value={value} onChange={(limits) => onChange({ ...value, ...limits })} currency={currency} />
      <fieldset className="m-0 mt-5 border-0 p-0">
        <legend className={filterLegend}>Location</legend>
        <CheckOption checked={!value.places.length} onChange={() => onChange({ ...value, places: [] })}>
          All locations
        </CheckOption>
        {places.map(([code, count]) => (
          <CheckOption
            key={code}
            checked={value.places.includes(code)}
            onChange={() => onChange({ ...value, places: flip(code) })}
          >
            <span className="min-w-0 truncate">{placeName(code)}</span>
            <small className="text-muted">{count}</small>
          </CheckOption>
        ))}
      </fieldset>
      {filtersOn(value) > 0 && (
        <button type="button" className={cn(ui.textBtn, 'mt-4')} onClick={() => onChange(everyListing)}>
          Clear filters
        </button>
      )}
    </FilterMenu>
  );
}

const columns = {
  watch: 'Watch',
  price: 'Price',
  date: 'Date',
  condition: 'Condition',
  place: 'Location',
  source: 'Source',
};
type Column = keyof typeof columns;

type TableProps = {
  label: string;
  listings: LiveListing[];
  sourceName: (id: string) => string;
  /** The date that counts for a listing, and what happened on it. */
  dateOf: (l: LiveListing) => { date: string; what: string } | null;
  /** Small print under the title. */
  noteOf: (l: LiveListing) => string | null;
  /** The rows start at the top again when this changes. */
  filters?: ListingChoice;
};

/** Rows are added while scrolling, so hundreds of listings do not slow the page down. */
const ROWS_AT_ONCE = 60;
const small = 'block text-xs leading-[1.5] text-ink-2';
// On phones the next column shows a little, so it is clear that the table goes on to the right.
const grid =
  'grid grid-cols-[56px_minmax(210px,1fr)_104px_96px_84px_104px_120px] gap-x-5 max-[760px]:grid-cols-[44px_110px_94px_92px_84px_104px_120px] max-[760px]:gap-x-2.5';
const conditionOf = (l: LiveListing) => (l.condition === 'new' ? 'New' : l.condition === 'unknown' ? null : 'Used');
/** 2026-12-26 as 26.12.2026 */
const inNumbers = (date: string) => date.split('-').reverse().join('.');
const { compare } = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/** The seller's photo. A white background in it takes the color of the card. */
function ListingPhoto({ src }: { src?: string }) {
  const [state, setState] = useState<'loading' | 'shown' | 'failed'>('loading');
  return (
    <span
      className={cn(
        'grid aspect-square place-items-center self-start overflow-hidden text-muted',
        state !== 'shown' && 'bg-[#eae8e2]',
      )}
    >
      {src && state !== 'failed' ? (
        <img
          className="size-full object-cover mix-blend-multiply"
          src={src}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onLoad={() => setState('shown')}
          onError={() => setState('failed')}
        />
      ) : (
        <NoPhotoIcon />
      )}
    </span>
  );
}

/**
 * Listings in a box that scrolls under its column names; a click on a name sorts by it, a second one turns the order
 * around. The parts are divs because Safari cannot stretch a link over a real table row.
 */
export default function ListingTable({ label, listings, sourceName, dateOf, noteOf, filters }: TableProps) {
  const [sort, setSort] = useState<{ by: Column; down: boolean }>({ by: 'date', down: true });
  const [count, setCount] = useState(ROWS_AT_ONCE);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollTo({ top: 0 });
  }, [sort, filters]);

  const valueOf: Record<Column, (l: LiveListing) => string | number | null> = {
    watch: (l) => l.title,
    price: (l) => l.price,
    date: (l) => dateOf(l)?.date ?? null,
    condition: conditionOf,
    place: (l) => (l.country === 'UNKNOWN' ? null : placeName(l.country)),
    source: (l) => sourceName(l.sourceId),
  };
  const rows = listings
    .map((listing) => ({ listing, value: valueOf[sort.by](listing) }))
    .sort(({ value: a }, { value: b }) => {
      // Whatever is not known comes last, in both directions.
      if (a === null || b === null) return Number(a === null) - Number(b === null);
      const order = typeof a === 'number' && typeof b === 'number' ? a - b : compare(String(a), String(b));
      return sort.down ? -order : order;
    });

  return (
    <div
      ref={box}
      className="max-h-[min(720px,76dvh)] overflow-auto overscroll-x-contain border-t border-line-2"
      onScroll={({ currentTarget: t }) => {
        if (count < rows.length && t.scrollHeight - t.scrollTop - t.clientHeight < 900) setCount(count + ROWS_AT_ONCE);
      }}
    >
      <div
        role="table"
        aria-label={label}
        aria-rowcount={rows.length + 1}
        className="min-w-[894px] max-[760px]:w-max max-[760px]:min-w-0"
      >
        <div role="row" className={cn(grid, 'sticky top-0 z-1 border-b border-line bg-page')}>
          {(Object.keys(columns) as Column[]).map((column) => {
            const active = sort.by === column;
            const Arrow = !active ? ChevronsUpDown : sort.down ? ArrowDown : ArrowUp;
            return (
              <div
                key={column}
                role="columnheader"
                aria-sort={active ? (sort.down ? 'descending' : 'ascending') : undefined}
                className={cn(column === 'watch' && 'col-span-2', column === 'price' && 'text-right')}
              >
                <button
                  type="button"
                  className={cn(
                    'inline-flex h-11 items-center gap-1 text-[13px] font-medium text-ink-2 hover:text-accent-text focus-visible:-outline-offset-2',
                    active && 'font-semibold text-ink',
                  )}
                  // Dates start with the newest, the rest with the lowest or with A.
                  onClick={() => setSort({ by: column, down: active ? !sort.down : column === 'date' })}
                >
                  {columns[column]}
                  <Arrow size={13} className={cn('shrink-0', !active && 'opacity-45')} aria-hidden />
                </button>
              </div>
            );
          })}
        </div>
        {rows.slice(0, count).map(({ listing: l }, i) => {
          const was = l.priceChanges?.at(-1)?.price;
          const reduced = was !== undefined && was > (l.originalPrice ?? l.price);
          const note = noteOf(l);
          const when = dateOf(l);
          return (
            <div
              key={l.url}
              role="row"
              aria-rowindex={i + 2}
              className={cn(grid, 'group relative items-center border-b border-line-2 py-2.5 text-[13px]')}
            >
              <div role="cell" className="col-span-2 grid grid-cols-subgrid items-center">
                <ListingPhoto src={l.image} />
                <span className="min-w-0">
                  <a
                    className="line-clamp-2 text-[14px] leading-[1.4] max-[760px]:line-clamp-3 max-[760px]:text-[13px] group-hover:underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent-strong"
                    href={l.url}
                    target="_blank"
                    rel="noreferrer"
                    title={when ? `${when.what} ${fmtDate(when.date)}` : undefined}
                  >
                    {l.title}
                  </a>
                  {note && <span className={small}>{note}</span>}
                </span>
              </div>
              <div role="cell" className="text-right whitespace-nowrap tabular-nums">
                <strong className="text-[15px] leading-tight font-semibold">
                  {l.originalCurrency ? '≈ ' : ''}
                  {money(l.price, l.currency)}
                </strong>
                {l.originalCurrency && (
                  <span className={small}>{money(l.originalPrice ?? null, l.originalCurrency)}</span>
                )}
                {reduced && <span className={small}>was {money(was, l.originalCurrency || l.currency)}</span>}
                {l.status !== 'asking' && (
                  <span className={cn(small, 'font-semibold text-[#a65a1f]')}>
                    {l.status === 'confirmed-sale' ? 'Sold' : 'Sold · last asked'}
                  </span>
                )}
              </div>
              <div role="cell" className="whitespace-nowrap tabular-nums">
                {when && inNumbers(when.date)}
              </div>
              <div role="cell">{conditionOf(l)}</div>
              <div role="cell">{placeName(l.country)}</div>
              <div role="cell">{sourceName(l.sourceId)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
