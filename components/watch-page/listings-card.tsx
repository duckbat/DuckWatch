'use client';
import { useState, type Ref } from 'react';
import { ArrowUpRight, ChevronRight } from 'lucide-react';
import BalanceSpring from '../loader/balance-spring';
import { fmtDate } from '../state/dates';
import { regionNames, type Prefs } from '../state/prefs';
import type { LiveListing, LiveResult } from '../state/types';
import LoadFailed from '../ui/load-failed';
import { cn, paper, ui } from '../ui/styles';
import ListingTable, {
  chosenListings,
  everyListing,
  filtersOn,
  ListingFilter,
  ListingSortMenu,
  newestFirst,
  type ListingChoice,
  type ListingSort,
} from './listing-table';
import { listingDate, sourceName } from './listings';
import { listingsCard as s, loaderAtOnce, refreshing } from './styles';
import type { WatchPrices } from './watch-prices';

type Props = {
  ref: Ref<HTMLElement>;
  /** Keeps the page from jumping while another variant loads. */
  minHeight?: number;
  prices: WatchPrices;
  live: LiveResult | null;
  state: 'loading' | 'ready' | 'error';
  /** The loader takes the place of a table, so it shows without a delay. */
  atOnce: boolean;
  prefs: Prefs;
  choice: ListingChoice;
  onChoice: (choice: ListingChoice) => void;
  showSimilar: boolean;
  onShowSimilar: (show: boolean) => void;
  /** Similar listings of other models that are not here yet. */
  otherSimilar: { count: number; loading: boolean };
  onRetry: () => void;
};

/** Every listing behind the prices, and under them the similar ones that do not count. */
export default function ListingsCard({
  ref,
  minHeight,
  prices,
  live,
  state,
  atOnce,
  prefs,
  choice,
  onChoice,
  showSimilar,
  onShowSimilar,
  otherSimilar,
  onRetry,
}: Props) {
  const { exactIn, similarIn, hasVariants, allDials, dialKnown } = prices;
  const chosen = chosenListings(exactIn, choice);
  const threads = live?.threads ?? [];
  const [sort, setSort] = useState<ListingSort>(newestFirst);
  const noteOf = (l: LiveListing) =>
    l.match === 'reference' && hasVariants && !allDials && !dialKnown ? 'Dial not stated' : null;
  const table = (label: string, rows: LiveListing[], filters?: ListingChoice) => (
    <ListingTable
      label={label}
      listings={rows}
      sourceName={sourceName}
      dateOf={listingDate}
      noteOf={noteOf}
      filters={filters}
      sort={filters ? sort : undefined}
      onSort={filters ? setSort : undefined}
      sortInHead={Boolean(filters)}
    />
  );
  return (
    <section
      ref={ref}
      style={{ minHeight }}
      className={cn(paper, s.card, state === 'loading' && refreshing)}
      aria-busy={state === 'loading'}
    >
      <div className={s.head}>
        <h2 className={s.title}>
          Listings{' '}
          {state !== 'error' && (
            <span className={cn(ui.countPill, 'text-ink-2')}>
              {filtersOn(choice) ? `${chosen.length} of ${exactIn.length}` : exactIn.length}
            </span>
          )}
        </h2>
        {exactIn.length > 0 && (
          <div className={s.tools}>
            <ListingFilter listings={exactIn} value={choice} onChange={onChoice} currency={prefs.currency} />
            {chosen.length > 0 && <ListingSortMenu label="Listings" value={sort} onChange={setSort} />}
          </div>
        )}
      </div>
      {state === 'loading' && !live ? (
        <BalanceSpring label="Loading listings…" className={cn('min-h-60', atOnce && loaderAtOnce)} />
      ) : state === 'error' ? (
        <LoadFailed what="the listings" onRetry={onRetry} />
      ) : chosen.length ? (
        table('Listings', chosen, choice)
      ) : exactIn.length ? (
        <p className={cn(ui.mutedLine, 'px-0')}>
          No listings with these filters.{' '}
          <button className={ui.textBtn} onClick={() => onChoice(everyListing)}>
            Clear filters
          </button>
        </p>
      ) : (
        <p className={cn(ui.mutedLine, 'px-0')}>
          No listings for this reference in {prefs.currency}
          {prefs.regions.length ? ` in ${regionNames(prefs.regions)}` : ''}.
        </p>
      )}
      {(similarIn.length > 0 || threads.length > 0 || (live?.otherSimilar ?? 0) > 0) && (
        <div className={s.similar}>
          <button className={ui.textBtn} aria-expanded={showSimilar} onClick={() => onShowSimilar(!showSimilar)}>
            {showSimilar ? 'Hide' : 'Show'} similar listings and unpriced threads (
            {similarIn.length + threads.length + otherSimilar.count}){' '}
            <ChevronRight size={14} className={showSimilar ? 'rotate-90' : ''} />
          </button>
          {showSimilar && (
            <>
              <p className={cn(ui.fine, 'mt-1 mb-3')}>
                Similar listings may be another dial, bracelet or reference. They are never used for the market price.
              </p>
              {otherSimilar.loading && <p className={cn(ui.mutedLine, 'px-0')}>Loading other models…</p>}
              {similarIn.length > 0 && table('Similar listings', similarIn)}
              {threads.length > 0 && (
                <ul className={s.threads}>
                  {threads.map((t) => (
                    <li key={t.url}>
                      <a href={t.url} target="_blank" rel="noreferrer">
                        {t.title} <ArrowUpRight size={12} />
                      </a>
                      <small>
                        {t.source} · {fmtDate(t.date)} · price not in preview
                      </small>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
