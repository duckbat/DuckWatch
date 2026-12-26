'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { cn, ui } from './ui';

export const filterLegend = 'mb-2.5 text-[14px] font-semibold';

/** A Filter button with the number of active filters, and the panel it opens. On phones the panel spans its toolbar. */
export default function FilterMenu({
  active,
  panelClassName,
  children,
}: {
  active: number;
  panelClassName?: string;
  children: ReactNode;
}) {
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
    <div className="-mr-3 min-[761px]:relative" ref={ref}>
      <button type="button" className={ui.button} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <SlidersHorizontal size={18} strokeWidth={2.2} aria-hidden />
        Filter
        {active > 0 && (
          <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ink px-1 text-[11px] text-white">
            {active}
          </span>
        )}
      </button>
      {open && (
        <div
          className={cn(
            'absolute top-[calc(100%+4px)] right-0 z-20 max-h-[min(560px,70dvh)] w-[min(380px,calc(100vw-32px))] overflow-y-auto rounded-xl border border-line bg-white p-5 shadow-[0_18px_50px_#25242026] min-[761px]:right-3',
            panelClassName,
          )}
          role="group"
          aria-label="Filters"
        >
          {children}
        </div>
      )}
    </div>
  );
}
