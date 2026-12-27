'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { cardShadow, cn, ui } from './ui';

export const filterLegend = 'mb-2.5 text-[14px] font-semibold';

type CheckOptionProps = { checked: boolean; onChange: () => void; children: ReactNode };

/** One line with a checkbox in a panel. */
export function CheckOption({ checked, onChange, children }: CheckOptionProps) {
  return (
    <label className="flex min-h-9 min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-[14px] text-ink-2">
      <input type="checkbox" className="size-4 accent-ink" checked={checked} onChange={onChange} />
      {children}
    </label>
  );
}

export type PriceLimits = { min?: string; max?: string };
type PriceRangeProps = { value: PriceLimits; onChange: (value: PriceLimits) => void; currency: string };

/** The lowest and highest price. They apply when a field is left or Enter is pressed, not on every digit. */
export function PriceRange({ value, onChange, currency }: PriceRangeProps) {
  const field = (key: 'min' | 'max', label: string) => (
    <input
      key={`${key}-${value[key] || ''}`}
      className={cn('w-full px-3 py-2.5 text-[14px] max-[760px]:text-[16px]', cardShadow)}
      type="number"
      inputMode="numeric"
      min={0}
      placeholder={label}
      aria-label={`${label} price in ${currency}`}
      defaultValue={value[key] || ''}
      onBlur={(e) => {
        const next = e.target.validity.valid ? e.target.value : '';
        if (next !== (value[key] || '')) onChange({ min: value.min, max: value.max, [key]: next || undefined });
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className={filterLegend}>Price ({currency})</legend>
      <div className="grid grid-cols-2 gap-2">
        {field('min', 'From')}
        {field('max', 'To')}
      </div>
    </fieldset>
  );
}

type DropdownProps = {
  /** What the panel is about. */
  label: string;
  /** Inside the button that opens it. */
  button: ReactNode;
  buttonClassName?: string;
  className?: string;
  panelClassName?: string;
  children: ReactNode;
};

/** A button and the panel it opens, until a click elsewhere or Escape. */
export function Dropdown({ label, button, buttonClassName, className, panelClassName, children }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current?.contains(e.target as Node)) return;
      // A typed price applies when its field is left, which would not happen once the panel is gone.
      if (ref.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      ref.current?.querySelector('button')?.focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div className={className} ref={ref}>
      <button
        type="button"
        className={cn(ui.button, buttonClassName)}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {button}
      </button>
      {open && (
        <div
          className={cn(
            'absolute top-[calc(100%+4px)] right-0 z-20 max-h-[min(560px,70dvh)] overflow-y-auto border border-line bg-white p-5 shadow-[0_18px_50px_#25242026]',
            panelClassName,
          )}
          role="group"
          aria-label={label}
        >
          {children}
        </div>
      )}
    </div>
  );
}

type FilterMenuProps = { active: number; panelClassName?: string; children: ReactNode };

/** A Filter button with the number of active filters, and their panel. On phones the panel spans its toolbar. */
export default function FilterMenu({ active, panelClassName, children }: FilterMenuProps) {
  return (
    <Dropdown
      label="Filters"
      className="-mr-3 min-[761px]:relative"
      panelClassName={cn('w-[min(380px,calc(100vw-32px))] min-[761px]:right-3', panelClassName)}
      button={
        <>
          <SlidersHorizontal size={18} strokeWidth={2.2} aria-hidden />
          Filter
          {active > 0 && (
            <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ink px-1 text-[11px] text-white">
              {active}
            </span>
          )}
        </>
      }
    >
      {children}
    </Dropdown>
  );
}
