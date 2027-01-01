'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronsUpDown } from 'lucide-react';
import { countries, money } from '../../lib/market';
import { fmtDate } from '../state/dates';
import type { LiveListing } from '../state/types';
import FilterMenu, { CheckOption, PriceRange, type PriceLimits } from '../ui/filter-menu';
import { cn, ui } from '../ui/styles';
import { NoPhotoIcon } from '../watch-card/watch-photo';
import { listingTable as s } from './styles';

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
    <FilterMenu
      active={filtersOn(value)}
      iconOnly
      className={s.filterMenu}
      buttonClassName={s.filterBtn}
      panelClassName={s.filter}
    >
      <PriceRange value={value} onChange={(limits) => onChange({ ...value, ...limits })} currency={currency} />
      <fieldset className={s.filterGroup}>
        <legend className={ui.filterLegend}>Location</legend>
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
export type ListingSort = { by: Column; down: boolean };
export const newestFirst: ListingSort = { by: 'date', down: true };

/** Icon-only sort control; the open list still names each order. */
export function ListingSortMenu({
  label,
  value,
  onChange,
}: {
  label: string;
  value: ListingSort;
  onChange: (sort: ListingSort) => void;
}) {
  const sortId = useId();
  return (
    <label className={s.phoneSort}>
      <span className="sr-only">Sort {label.toLowerCase()}</span>
      <ArrowUpDown size={16} strokeWidth={2.2} aria-hidden />
      <select
        id={sortId}
        className={s.phoneSortSelect}
        aria-label={`Sort ${label.toLowerCase()}`}
        value={`${value.by}:${value.down ? 'down' : 'up'}`}
        onChange={(e) => {
          const [by, dir] = e.target.value.split(':') as [Column, 'down' | 'up'];
          onChange({ by, down: dir === 'down' });
        }}
      >
        {(Object.keys(columns) as Column[]).flatMap((column) => [
          <option key={`${column}-down`} value={`${column}:down`}>
            {columns[column]}
            {column === 'price' ? ', high to low' : column === 'date' ? ', newest first' : ', Z to A'}
          </option>,
          <option key={`${column}-up`} value={`${column}:up`}>
            {columns[column]}
            {column === 'price' ? ', low to high' : column === 'date' ? ', oldest first' : ', A to Z'}
          </option>,
        ])}
      </select>
    </label>
  );
}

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
  sort?: ListingSort;
  onSort?: (sort: ListingSort) => void;
  /** The sort control sits in the card head instead of above the cards. */
  sortInHead?: boolean;
};

/** Rows are added while scrolling, so hundreds of listings do not slow the page down. */
const ROWS_AT_ONCE = 60;
const conditionOf = (l: LiveListing) => (l.condition === 'new' ? 'New' : l.condition === 'unknown' ? null : 'Used');
/** 2026-12-26 as 26.12.2026 */
const inNumbers = (date: string) => date.split('-').reverse().join('.');
const { compare } = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/** The seller's photo. A white background in it takes the color of the card. */
function ListingPhoto({ src }: { src?: string }) {
  const [state, setState] = useState<'loading' | 'shown' | 'failed'>('loading');
  return (
    <span className={cn(s.photo, state !== 'shown' && 'bg-[#eae8e2]')}>
      {src && state !== 'failed' ? (
        <img
          className={s.photoImage}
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
export default function ListingTable({
  label,
  listings,
  sourceName,
  dateOf,
  noteOf,
  filters,
  sort: chosenSort,
  onSort,
  sortInHead,
}: TableProps) {
  const [ownSort, setOwnSort] = useState<ListingSort>(newestFirst);
  const sort = chosenSort ?? ownSort;
  const setSort = onSort ?? setOwnSort;
  const [count, setCount] = useState(ROWS_AT_ONCE);
  const box = useRef<HTMLDivElement>(null);
  const phoneBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollTo({ top: 0 });
    phoneBox.current?.scrollTo({ top: 0 });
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

  const shown = rows.slice(0, count);
  const more = ({ currentTarget: t }: { currentTarget: HTMLDivElement }) => {
    if (count < rows.length && t.scrollHeight - t.scrollTop - t.clientHeight < 900) setCount(count + ROWS_AT_ONCE);
  };

  return (
    <>
      <div className={s.phone}>
        {!sortInHead && <ListingSortMenu label={label} value={sort} onChange={setSort} />}
        <div ref={phoneBox} className={s.scroller} onScroll={more}>
          <ul className={s.cards} aria-label={label}>
            {shown.map(({ listing: l }) => {
              const was = l.priceChanges?.at(-1)?.price;
              const reduced = was !== undefined && was > (l.originalPrice ?? l.price);
              const note = noteOf(l);
              const when = dateOf(l);
              return (
                <li key={l.url} className={s.card}>
                  <ListingPhoto src={l.image} />
                  <span className="min-w-0">
                    <a className={s.cardTitle} href={l.url} target="_blank" rel="noreferrer">
                      {l.title}
                    </a>
                    {note && <span className={s.small}>{note}</span>}
                    <span className={s.cardMeta}>
                      {when && <span>{inNumbers(when.date)}</span>}
                      {conditionOf(l) && <span>{conditionOf(l)}</span>}
                      {l.country !== 'UNKNOWN' && <span>{placeName(l.country)}</span>}
                      <span>{sourceName(l.sourceId)}</span>
                    </span>
                  </span>
                  <span className={s.price}>
                    <strong className={s.amount}>
                      {l.originalCurrency ? '≈ ' : ''}
                      {money(l.price, l.currency)}
                    </strong>
                    {l.originalCurrency && (
                      <span className={s.small}>{money(l.originalPrice ?? null, l.originalCurrency)}</span>
                    )}
                    {reduced && <span className={s.small}>was {money(was, l.originalCurrency || l.currency)}</span>}
                    {l.status !== 'asking' && (
                      <span className={cn(s.small, s.deal)}>
                        {l.status === 'confirmed-sale' ? 'Sold' : 'Sold · last asked'}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div ref={box} className={cn(s.scroller, s.desktop)} onScroll={more}>
        <div role="table" aria-label={label} aria-rowcount={rows.length + 1} className={s.table}>
          <div role="row" className={cn(s.grid, s.head)}>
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
                    className={cn(s.sort, active && 'font-semibold text-ink')}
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
              <div key={l.url} role="row" aria-rowindex={i + 2} className={cn(s.grid, s.row)}>
                <div role="cell" className={s.item}>
                  <ListingPhoto src={l.image} />
                  <span className="min-w-0">
                    <a
                      className={s.title}
                      href={l.url}
                      target="_blank"
                      rel="noreferrer"
                      title={when ? `${when.what} ${fmtDate(when.date)}` : undefined}
                    >
                      {l.title}
                    </a>
                    {note && <span className={s.small}>{note}</span>}
                  </span>
                </div>
                <div role="cell" className={s.price}>
                  <strong className={s.amount}>
                    {l.originalCurrency ? '≈ ' : ''}
                    {money(l.price, l.currency)}
                  </strong>
                  {l.originalCurrency && (
                    <span className={s.small}>{money(l.originalPrice ?? null, l.originalCurrency)}</span>
                  )}
                  {reduced && <span className={s.small}>was {money(was, l.originalCurrency || l.currency)}</span>}
                  {l.status !== 'asking' && (
                    <span className={cn(s.small, s.deal)}>
                      {l.status === 'confirmed-sale' ? 'Sold' : 'Sold · last asked'}
                    </span>
                  )}
                </div>
                <div role="cell" className={s.nowrap}>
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
    </>
  );
}
