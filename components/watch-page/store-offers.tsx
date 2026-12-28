import { ArrowUpRight, ChevronRight } from 'lucide-react';
import { countries, money } from '../../lib/market';
import { fmtDate } from '../state/dates';
import type { LiveListing } from '../state/types';
import { Modal } from '../ui/modal';
import { cn, ui } from '../ui/styles';
import { Tabs } from '../ui/tabs';
import { offerCountry, sourceName } from './listings';
import { offers as s } from './styles';
import { medianOffer, type WatchPrices } from './watch-prices';

const regions: [string, string][] = [
  ['Global', 'All'],
  ['EU', 'Europe'],
  ['GB', 'UK'],
  ['US', 'US'],
  ['Asia', 'Asia'],
  ['JP', 'Japan'],
  ['HK', 'Hong Kong'],
];

/** A shop and what it asks. `more`: how many dearer ones it has. */
function OfferRow({ offer: l, more = 0 }: { offer: LiveListing; more?: number }) {
  return (
    <a className={cn(s.row, l.archived && s.rowGone)} href={l.url} target="_blank" rel="noreferrer">
      <span className="min-w-0 flex-1">
        <strong>{sourceName(l.sourceId)}</strong>
        <small>
          {countries[offerCountry(l)] || 'Location not stated'} ·{' '}
          {l.archived
            ? `last seen ${fmtDate((l.lastSeenAt || l.collectedAt).slice(0, 10))}`
            : `in stock · checked ${fmtDate(l.observedAt)}`}
        </small>
        <small className="truncate">{l.title}</small>
        {more > 0 && <small>Cheapest of {more + 1} offers on this website</small>}
      </span>
      <span className="shrink-0 text-right">
        <strong>{money(l.price, l.currency)}</strong>
        {l.originalCurrency && <small>{money(l.originalPrice ?? null, l.originalCurrency)}</small>}
      </span>
      <ArrowUpRight size={15} />
    </a>
  );
}

/** The chosen region, and whether shops with none left are shown too. */
export type OffersView = { region: string; showGone: boolean };

type Props = {
  reference: string;
  currency: string;
  prices: WatchPrices;
  view: OffersView;
  onView: (view: OffersView) => void;
  onClose: () => void;
};

/** The shops that sell the watch new, by region. */
export default function StoreOffers({ reference, currency, prices, view, onView, onClose }: Props) {
  const { region, showGone } = view;
  const { current, gone } = prices.sitesIn(region);
  const inStock = prices.offersIn(region).filter((o) => !o.archived);
  return (
    <Modal label={`New price · Ref. ${reference}`} className="w-[640px]" onClose={onClose}>
      <h2 className={s.title}>New price · Ref. {reference}</h2>
      <p className={s.intro}>Where it is for sale new: one offer per website (its cheapest), prices in {currency}.</p>
      <Tabs
        label="Region"
        className={s.regions}
        divider
        items={regions.map(([r, label]) => {
          const sites = prices.sitesIn(r).current;
          const value = medianOffer(sites);
          return [
            r,
            <>
              {label}
              <small>{value === null ? 'none' : `${money(value, currency)} · ${sites.length}`}</small>
            </>,
          ] as const;
        })}
        value={region}
        onChange={(chosen) => onView({ ...view, region: chosen })}
      />
      {current.length ? (
        <div>
          {current.map((l) => (
            <OfferRow key={l.url} offer={l} more={inStock.filter((o) => o.sourceId === l.sourceId).length - 1} />
          ))}
        </div>
      ) : (
        <p className={cn(ui.mutedLine, s.none)}>
          Not for sale new{' '}
          {region === 'Global' ? 'at the checked stores' : `in ${regions.find(([r]) => r === region)?.[1]}`} right now.
        </p>
      )}
      {gone.length > 0 && (
        <div className={s.gone}>
          <button
            className={ui.textBtn}
            aria-expanded={showGone}
            onClick={() => onView({ ...view, showGone: !showGone })}
          >
            {showGone ? 'Hide' : 'Show'} {gone.length} no longer listed{' '}
            <ChevronRight size={14} className={showGone ? 'rotate-90' : ''} />
          </button>
          {showGone && (
            <div>
              {gone.map((l) => (
                <OfferRow key={l.url} offer={l} />
              ))}
            </div>
          )}
        </div>
      )}
      <p className={cn(ui.fine, 'mt-3.5 mb-0')}>
        Checked: eBay dealers (US, EU, Asia), Laatukellot and Keskisen Kello (Finland), Commit Ginza (Japan, tax
        included), 28 Watches (Hong Kong). Store asking prices, not official retail.
      </p>
    </Modal>
  );
}
