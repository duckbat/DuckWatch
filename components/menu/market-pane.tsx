import { Check } from 'lucide-react';
import { currencies } from '../../lib/market';
import { ALL_WORLD, regions, toggleRegion, type Prefs } from '../state/prefs';
import { marketPane as s, menuPane } from './styles';

const currencySymbol = (currency: string) =>
  new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
    .formatToParts(0)
    .find((p) => p.type === 'currency')?.value;

/** Where the sellers are, and the currency of every price on the site. */
export function MarketPane({ prefs, onPrefs }: { prefs: Prefs; onPrefs: (p: Prefs) => void }) {
  return (
    <>
      <h3 className={menuPane.title} id="menu-region">
        Seller location
      </h3>
      <div className={s.regions} role="group" aria-labelledby="menu-region">
        <button
          type="button"
          className={s.option}
          aria-pressed={!prefs.regions.length}
          onClick={() => onPrefs({ ...prefs, regions: [] })}
        >
          {ALL_WORLD}
          {!prefs.regions.length && <Check size={15} aria-hidden />}
        </button>
        {regions.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={s.option}
            aria-pressed={prefs.regions.includes(value)}
            onClick={() => onPrefs({ ...prefs, regions: toggleRegion(prefs.regions, value) })}
          >
            {label}
            {prefs.regions.includes(value) && <Check size={15} aria-hidden />}
          </button>
        ))}
      </div>
      <h3 className={menuPane.title} id="menu-currency">
        Currency
      </h3>
      <div className={s.currencies} role="group" aria-labelledby="menu-currency">
        {currencies.map((c) => (
          <button
            key={c}
            type="button"
            className={s.option}
            aria-pressed={prefs.currency === c}
            onClick={() => onPrefs({ ...prefs, currency: c })}
          >
            <span>
              {c}
              {currencySymbol(c) !== c && <span className="ml-1.5 text-muted">{currencySymbol(c)}</span>}
            </span>
            {prefs.currency === c && <Check size={15} aria-hidden />}
          </button>
        ))}
      </div>
    </>
  );
}
