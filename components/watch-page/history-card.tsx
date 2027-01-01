import { ChevronDown, Globe2 } from 'lucide-react';
import BalanceSpring from '../loader/balance-spring';
import { ALL_WORLD, periods, regionNames, regions, toggleRegion, type Prefs } from '../state/prefs';
import { CheckOption, Dropdown } from '../ui/filter-menu';
import InfoTip from '../ui/info-tip';
import LoadFailed from '../ui/load-failed';
import { cn, paper, ui } from '../ui/styles';
import { Tabs } from '../ui/tabs';
import PriceHistory from './price-history';
import { historyCard as s, loaderAtOnce } from './styles';
import type { WatchPrices } from './watch-prices';

type Props = {
  prices: WatchPrices;
  state: 'loading' | 'ready' | 'error';
  /** Nothing is known yet, not even older prices. */
  empty: boolean;
  /** The loader takes the place of a chart, so it shows without a delay. */
  atOnce: boolean;
  prefs: Prefs;
  onPrefs: (p: Prefs) => void;
  onRetry: () => void;
};

/** The price history on a card, with the regions and the time range to show. Both count for the whole page. */
export default function HistoryCard({ prices, state, empty, atOnce, prefs, onPrefs, onRetry }: Props) {
  const { medianDaysListed } = prices;
  const loading = state === 'loading' && empty;
  const facts = [
    ['Prices found', state === 'error' ? '—' : prices.count.toLocaleString('en')],
    ['Typical time listed', medianDaysListed === null ? '—' : `${Math.round(medianDaysListed)} days`],
  ];
  return (
    <section className={cn(paper, s.card)} aria-labelledby="history-title">
      <div className={s.head}>
        <h2 id="history-title" className={s.title}>
          Price history
        </h2>
        <Dropdown
          label="Regions"
          className="relative min-w-0"
          buttonClassName="max-w-full"
          panelClassName={s.regions}
          button={
            <>
              <Globe2 size={16} className="shrink-0" aria-hidden />
              <span className="sr-only">Regions:</span>
              <span className="truncate">{regionNames(prefs.regions)}</span>
              <ChevronDown size={14} className="shrink-0" aria-hidden />
            </>
          }
        >
          <CheckOption checked={!prefs.regions.length} onChange={() => onPrefs({ ...prefs, regions: [] })}>
            {ALL_WORLD}
          </CheckOption>
          {regions.map(([region, name]) => (
            <CheckOption
              key={region}
              checked={prefs.regions.includes(region)}
              onChange={() => onPrefs({ ...prefs, regions: toggleRegion(prefs.regions, region) })}
            >
              {name}
            </CheckOption>
          ))}
        </Dropdown>
        <InfoTip label="How to use the price history" className="-mr-3">
          Each dot is the median price of one {prefs.period === '36500' ? 'month' : 'week'}. Hold and drag from one dot
          to another to see how much the price changed between them. Pinch to zoom the dates.
        </InfoTip>
      </div>
      <Tabs
        label="Time range"
        size="sm"
        items={periods}
        value={prefs.period}
        onChange={(period) => onPrefs({ ...prefs, period })}
      />
      {loading ? (
        <BalanceSpring label="Loading price history…" className={cn(s.chart, 'min-h-0', atOnce && loaderAtOnce)} />
      ) : state === 'error' ? (
        <LoadFailed what="the price history" onRetry={onRetry} className={s.chart} />
      ) : (
        <PriceHistory key={prefs.period} prices={prices.history} currency={prefs.currency} period={prefs.period} />
      )}
      <dl className={s.facts}>
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{loading ? <span className={ui.skeletonLine} style={{ width: 60 }} /> : value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
