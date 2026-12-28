import type { Fx } from '../../lib/market';
import type { LiveResult } from '../state/types';
import { SourcesLine } from '../ui/source-list';
import { cn, ui } from '../ui/styles';
import { sourceLine } from './listings';
import { status as s } from './styles';
import type { WatchPrices } from './watch-prices';

type Props = {
  live: LiveResult | null;
  state: 'loading' | 'ready' | 'error';
  error: string;
  prices: WatchPrices;
  fx: Fx | null | undefined;
  onCurrency: (currency: string) => void;
};

function ago(iso: string) {
  const m = Math.round((Date.now() - +new Date(iso)) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
}

/** How fresh the prices are and where they come from. */
export default function PricesStatus({ live, state, error, prices, fx, onCurrency }: Props) {
  const { otherCurrency, convertedCount } = prices;
  const answered = live?.sources.filter((source) => source.status === 'ok').length ?? 0;
  return (
    <SourcesLine
      sources={live && live.sources.map(sourceLine)}
      note={convertedCount > 0 && fx && `Other currencies converted at ECB rates of ${fx.date}.`}
    >
      <span className={cn(s.dot, state === 'loading' && s.dotLoading, state === 'error' && s.dotError)} />
      <span>
        {state === 'loading' ? (
          'Checking marketplaces…'
        ) : state === 'error' ? (
          error
        ) : (
          <>
            Updated {live && ago(live.fetchedAt)} from {answered} sources
            {live?.refreshing && ' · checking for newer prices…'}
            {otherCurrency.count > 0 && (
              <>
                {' '}
                ·{' '}
                <button className={cn(ui.textBtn, 'underline')} onClick={() => onCurrency(otherCurrency.top)}>
                  {otherCurrency.count} more in {otherCurrency.top}
                </button>
              </>
            )}
          </>
        )}
      </span>
    </SourcesLine>
  );
}
