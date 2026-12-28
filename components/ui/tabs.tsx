'use client';
import type { ReactNode } from 'react';
import { cn, tabs as s } from './styles';

type Props<T extends string> = {
  label: string;
  items: readonly (readonly [T, ReactNode])[];
  value: T;
  onChange: (value: T) => void;
  size?: 'md' | 'sm';
  /** Draws a rule under the row. */
  divider?: boolean;
  className?: string;
};

/** A row of tabs that selects one value, which has a line under it. */
export function Tabs<T extends string>({ label, items, value, onChange, size = 'md', divider, className }: Props<T>) {
  return (
    // The first word starts where the row does; its button has room around it, for fingers.
    <div className={cn('-ml-2 flex', divider && s.tabs, className)} role="tablist" aria-label={label}>
      {items.map(([v, l]) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={value === v}
          className={cn(s.tab, size === 'sm' ? 'py-1.5 text-[13px]' : 'py-2 text-sm', value === v && s.tabOn)}
          onClick={() => onChange(v)}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
