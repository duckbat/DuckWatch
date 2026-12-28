'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { cardShadow, cn, filterMenu as s, ui } from './styles';

type CheckOptionProps = { checked: boolean; onChange: () => void; children: ReactNode };

/** One line with a checkbox in a panel. */
export function CheckOption({ checked, onChange, children }: CheckOptionProps) {
  return (
    <label className={s.check}>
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
      className={cn(s.amount, cardShadow)}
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
    <fieldset className={s.group}>
      <legend className={ui.filterLegend}>Price ({currency})</legend>
      <div className={s.amounts}>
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
        <div className={cn(s.panel, panelClassName)} role="group" aria-label={label}>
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
      className={s.menu}
      panelClassName={cn(s.menuPanel, panelClassName)}
      button={
        <>
          <SlidersHorizontal size={18} strokeWidth={2.2} aria-hidden />
          Filter
          {active > 0 && <span className={s.count}>{active}</span>}
        </>
      }
    >
      {children}
    </Dropdown>
  );
}
