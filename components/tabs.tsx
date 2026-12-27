'use client';
import type { ReactNode } from 'react';
import { cn } from './ui';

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
    <div
      className={cn('-ml-2 flex', divider && 'ml-0 overflow-x-auto border-b border-line', className)}
      role="tablist"
      aria-label={label}
    >
      {items.map(([v, l]) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={value === v}
          className={cn(
            'relative px-2 font-medium whitespace-nowrap text-ink-2 transition-colors duration-150 hover:text-ink focus-visible:-outline-offset-2',
            "after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:content-['']",
            size === 'sm' ? 'py-1.5 text-[13px]' : 'py-2 text-sm',
            value === v && 'font-semibold text-ink after:bg-accent-strong',
          )}
          onClick={() => onChange(v)}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
