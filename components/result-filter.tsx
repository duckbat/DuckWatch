'use client';
import DialDab, { dialColor } from './dial-dab';
import FilterMenu, { filterLegend, PriceRange } from './filter-menu';
import { filterKeys, type ResultFilters } from './shared';
import { cardShadow, cn, ui } from './ui';

const chip = cn(
  'inline-flex min-h-9 items-center gap-1.5 border border-line bg-white px-3 text-[13px] text-ink-2 hover:border-[#f1d77a]',
  'aria-pressed:border-[#f1d77a] aria-pressed:bg-accent-soft aria-pressed:font-semibold aria-pressed:text-ink',
  cardShadow,
);

type Props = {
  value: ResultFilters;
  onChange: (filters: ResultFilters) => void;
  dials: string[];
  materials: string[];
  currency: string;
};

/** The one Filter button of a results page: price, dial colour and material. */
export default function ResultFilter({ value, onChange, dials, materials, currency }: Props) {
  const active =
    Number(Boolean(value.min || value.max)) + Number(Boolean(value.dial)) + Number(Boolean(value.material));

  const chips = (key: 'dial' | 'material', title: string, options: string[]) =>
    options.length > 0 && (
      <fieldset className="m-0 mt-5 border-0 p-0">
        <legend className={filterLegend}>{title}</legend>
        <div className="flex flex-wrap gap-2">
          {options.map((o) => (
            <button
              key={o}
              type="button"
              className={chip}
              aria-pressed={value[key] === o}
              onClick={() => onChange({ ...value, [key]: value[key] === o ? undefined : o })}
            >
              {key === 'dial' && <DialDab color={dialColor(o)} className="-ml-1 size-5 shrink-0" />}
              {o[0].toUpperCase() + o.slice(1)}
            </button>
          ))}
        </div>
      </fieldset>
    );

  return (
    <FilterMenu active={active}>
      <PriceRange value={value} onChange={(limits) => onChange({ ...value, ...limits })} currency={currency} />
      {chips('dial', 'Dial colour', dials)}
      {chips('material', 'Material', materials)}
      {active > 0 && (
        <>
          <p className="mt-5 mb-2 text-xs text-ink-2">Watches without this information are hidden.</p>
          <button
            type="button"
            className={ui.textBtn}
            onClick={() => onChange(Object.fromEntries(filterKeys.map((k) => [k, undefined])))}
          >
            Clear filters
          </button>
        </>
      )}
    </FilterMenu>
  );
}
