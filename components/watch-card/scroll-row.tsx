'use client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../ui/styles';
import { scrollRow as s } from './styles';

type ScrollRowProps = { label: string; large?: boolean; children: ReactNode };

/**
 * A horizontal row of canvases. It scrolls by touch and trackpad; a button shows only when that side has more.
 * large: for WatchCard.
 */
export function ScrollRow({ label, large, children }: ScrollRowProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const update = useCallback(() => {
    const row = ref.current;
    if (!row) return;
    const left = row.scrollLeft > 4;
    const right = row.scrollLeft + row.clientWidth < row.scrollWidth - 4;
    setMore((was) => (was.left === left && was.right === right ? was : { left, right }));
  }, []);
  useEffect(() => {
    update();
    const observer = new ResizeObserver(update);
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [update, children]);
  const button = cn(s.button, large ? 'top-[118px]' : 'top-[90px]');
  const by = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <div className="relative">
      {more.left && (
        <button className={cn(button, 'left-2.5')} aria-label={`Scroll ${label} left`} onClick={() => by(-1)}>
          <ChevronLeft size={20} />
        </button>
      )}
      <div className={cn(s.row, large ? s.large : s.small)} ref={ref} onScroll={update} role="list" aria-label={label}>
        {children}
      </div>
      {more.right && (
        <button className={cn(button, 'right-2.5')} aria-label={`Scroll ${label} right`} onClick={() => by(1)}>
          <ChevronRight size={20} />
        </button>
      )}
    </div>
  );
}
