'use client';
import FilterMenu, { filterLegend } from './filter-menu';
import { filterKeys, type ResultFilters } from './shared';
import { ui } from './ui';

const swatches: Record<string, string> = {
  black: '#1f1e1b',
  white: '#ffffff',
  blue: '#2b5fa5',
  green: '#2f7d57',
  silver: '#d5d6d8',
  grey: '#8d8f92',
  champagne: '#e6cf9c',
  brown: '#7a5234',
  pink: '#eeb4bf',
  purple: '#74508f',
  red: '#b3342b',
  orange: '#e57f2b',
  yellow: '#f2c632',
  salmon: '#f0a58c',
  turquoise: '#5fc6c4',
  beige: '#dccdb0',
  ivory: '#f5efdc',
  slate: '#5c6670',
  rhodium: '#a9acb0',
  anthracite: '#3d4044',
  cream: '#f4ebcf',
  coral: '#ee7460',
};

const chip =
  'inline-flex min-h-9 items-center gap-2 rounded-lg border border-line px-3 text-[13px] text-ink-2 hover:border-[#c0beb9] aria-pressed:border-ink aria-pressed:text-ink aria-pressed:font-semibold';
const priceInput = 'w-full rounded-lg px-3 py-2.5 text-[14px] max-[760px]:text-[16px]';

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
        <div className="flex flex-wrap gap-1.5">
          {options.map((o) => (
            <button
              key={o}
              type="button"
              className={chip}
              aria-pressed={value[key] === o}
              onClick={() => onChange({ ...value, [key]: value[key] === o ? undefined : o })}
            >
              {key === 'dial' && (
                <span
                  className="size-3.5 rounded-full border border-black/15"
                  style={{ background: swatches[o] }}
                  aria-hidden
                />
              )}
              {o[0].toUpperCase() + o.slice(1)}
            </button>
          ))}
        </div>
      </fieldset>
    );
  // Prices apply when the field is left or Enter is pressed, not on every digit.
  const price = (key: 'min' | 'max', label: string) => (
    <input
      key={`${key}-${value[key] || ''}`}
      className={priceInput}
      type="number"
      inputMode="numeric"
      min={0}
      placeholder={label}
      aria-label={`${label} price in ${currency}`}
      defaultValue={value[key] || ''}
      onBlur={(e) => {
        const next = e.target.validity.valid ? e.target.value : '';
        if (next !== (value[key] || '')) onChange({ ...value, [key]: next || undefined });
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );

  return (
    <FilterMenu active={active}>
      <fieldset className="m-0 border-0 p-0">
        <legend className={filterLegend}>Price ({currency})</legend>
        <div className="grid grid-cols-2 gap-2">
          {price('min', 'From')}
          {price('max', 'To')}
        </div>
      </fieldset>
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
