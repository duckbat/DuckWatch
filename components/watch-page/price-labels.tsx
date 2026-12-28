import { ArrowUpRight, ChevronRight } from 'lucide-react';
import { countries, money } from '../../lib/market';
import { fmtDate, today } from '../state/dates';
import type { Prefs } from '../state/prefs';
import { cn, ui } from '../ui/styles';
import { listingDate, listingPrice, sourceName } from './listings';
import PriceLabel from './price-label';
import { labels as s } from './styles';
import { medianOffer, type WatchPrices } from './watch-prices';

type Props = {
  prices: WatchPrices;
  state: 'loading' | 'ready' | 'error';
  prefs: Prefs;
  onPrefs: (p: Prefs) => void;
};

const periodWords: Record<string, string> = {
  30: 'past month',
  90: 'past 3 months',
  180: 'past 6 months',
  365: 'past year',
  36500: 'all time',
};
/** The chosen time range in words, such as "past year". */
export const periodWord = (period: string) => periodWords[period];

const scopeWords = ({ hasVariants, allDials }: WatchPrices) =>
  hasVariants ? (allDials ? ', all variants' : ', this variant') : '';

/** What the watch costs second-hand: the median, or the cheapest one. */
export function MarketLabel({ prices, state, prefs, onPrefs }: Props) {
  const { lowest, forSale, marketPrice, change1y, hasVariants, allDials } = prices;
  const median = prefs.marketShows === 'median';
  const loading = state === 'loading';
  const words = scopeWords(prices);
  const about = median
    ? `The median of asking prices and published sales, ${periodWord(prefs.period)}${words}. Prices far from the rest are left out.`
    : forSale || !lowest
      ? `The lowest asking price for sale now${words}. Prices far from the rest are left out.`
      : `None is for sale now, so this is the lowest price found, ${periodWord(prefs.period)}${words}.`;

  const nothing = () => {
    if (loading) return 'Checking marketplaces…';
    if (state === 'error') return 'Could not check the prices';
    return hasVariants && !allDials ? 'No prices for this variant yet' : 'No prices found yet';
  };
  const date = lowest && listingDate(lowest);
  return (
    <PriceLabel
      title="Market price"
      about={about}
      updating={loading}
      price={
        loading && !lowest ? (
          <span className={s.priceLoading} aria-label="Loading market price" />
        ) : (
          <strong className={cn(s.marketPrice, loading && s.updating)}>
            {median ? money(marketPrice, prefs.currency) : listingPrice(lowest)}
          </strong>
        )
      }
      shows={lowest && prefs.marketShows}
      onShows={(marketShows) => onPrefs({ ...prefs, marketShows })}
    >
      {!lowest ? (
        nothing()
      ) : median ? (
        <>
          <span>as of {fmtDate(today())}</span>
          {change1y !== null && (
            <span className={cn(s.change, change1y >= 0 ? s.rise : s.fall)}>
              {change1y >= 0 ? '+' : ''}
              {(change1y * 100).toFixed(1)}% over 1 year
            </span>
          )}
        </>
      ) : (
        <>
          <span>
            {[countries[lowest.country], date && `${date.what} ${fmtDate(date.date)}`].filter(Boolean).join(' · ')}
          </span>
          <a className={cn(ui.textBtn, 'text-xs')} href={lowest.url} target="_blank" rel="noreferrer">
            See it at {sourceName(lowest.sourceId)} <ArrowUpRight size={13} aria-hidden />
          </a>
        </>
      )}
    </PriceLabel>
  );
}

/** What shops ask for a new one: the median, or the cheapest. */
export function StoreLabel({ prices, state, prefs, onPrefs, onOffers }: Props & { onOffers: () => void }) {
  const { current, gone } = prices.sitesIn('Global');
  const cheapest = current.at(0);
  const median = prefs.storeShows === 'median';
  const loading = state === 'loading';
  const words = scopeWords(prices);

  const where = () => {
    if (!cheapest) {
      if (loading) return 'Checking watch stores…';
      return state === 'error' ? 'Could not check the stores' : 'Not for sale new at the checked stores';
    }
    return median
      ? `${current.length} website${current.length === 1 ? '' : 's'}`
      : `at ${sourceName(cheapest.sourceId)}`;
  };
  return (
    <PriceLabel
      title="Store price"
      about={
        median
          ? `The median of the shops that sell it new, with the cheapest offer of each${words}.`
          : `The cheapest new one in stock at the checked shops${words}.`
      }
      updating={loading}
      price={
        loading && !cheapest ? (
          <span className={s.priceLoading} aria-label="Loading store prices" />
        ) : (
          <strong className={cn(s.storePrice, loading && s.updating)}>
            {median && cheapest ? money(medianOffer(current), prefs.currency) : listingPrice(cheapest)}
          </strong>
        )
      }
      shows={cheapest && prefs.storeShows}
      onShows={(storeShows) => onPrefs({ ...prefs, storeShows })}
    >
      <span>{where()}</span>
      {(cheapest || gone.length > 0) && (
        <button className={cn(ui.textBtn, 'text-xs')} onClick={onOffers}>
          See prices and places <ChevronRight size={13} />
        </button>
      )}
    </PriceLabel>
  );
}
