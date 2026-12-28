'use client';
import DialDab, { dialColor } from '../paint/dial-dab';
import { filterKeys, type ResultFilters } from '../state/route';
import FilterMenu, { PriceRange } from '../ui/filter-menu';
import { ui } from '../ui/styles';
import { resultFilter as s } from './styles';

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
      <fieldset className={s.group}>
        <legend className={ui.filterLegend}>{title}</legend>
        <div className={s.chips}>
          {options.map((o) => (
            <button
              key={o}
              type="button"
              className={s.chip}
              aria-pressed={value[key] === o}
              onClick={() => onChange({ ...value, [key]: value[key] === o ? undefined : o })}
            >
              {key === 'dial' && <DialDab color={dialColor(o)} className={s.chipIcon} />}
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
          <p className={s.note}>Watches without this information are hidden.</p>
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
