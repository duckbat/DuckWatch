'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { cn, ui } from './ui';

/** The part of a watch that still shows, and can be pointed at, when many share the row. Past that the row scrolls. */
const MIN_SHOWN = 44;
/** How the pictures lie in the pile, from the top one down. */
const TILTS = [0, 2.4, -1.8, 3.2, -2.8, 1.5];

type Props = {
  title: string;
  watches: { id: string; card: ReactNode }[];
  /** Of the row, of one watch, and between two watches, in pixels. */
  row: number;
  width: number;
  gap: number;
};

/**
 * Framed watches in a pile, the first on top. Pointing at the pile slides them out along the row; when they do not all
 * fit they keep overlapping, and the one pointed at comes to the front. By touch, a tap does what pointing does.
 */
export default function WatchStack({ title, watches, row, width, gap }: Props) {
  const [open, setOpen] = useState(false);
  const [front, setFront] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const touch = useRef(false);

  const last = watches.length - 1;
  const step = last ? Math.min(width + gap, Math.max(MIN_SHOWN, (row - width) / last)) : 0;
  const overlap = step < width;
  const top = open ? Math.min(front, last) : 0;

  const close = () => {
    setOpen(false);
    setFront(0);
    list.current?.parentElement?.scrollTo({ left: 0 });
  };
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!list.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  /** Which watch is at this place once all have slid out. Not taken from the event, as they still move under the pointer. */
  const watchAt = (clientX: number) => {
    const x = clientX - list.current!.getBoundingClientRect().left;
    if (x < top * step) return Math.max(0, Math.floor(x / step));
    if (x > top * step + width) return Math.min(last, Math.ceil((x - width) / step));
    return top;
  };
  const indexOf = (target: EventTarget) =>
    [...list.current!.children].findIndex((item) => item.contains(target as Node));

  return (
    <section className="mt-9">
      <h2 className="m-0 text-[19px]">
        {title} {last > 0 && <span className={ui.countPill}>{watches.length}</span>}
      </h2>
      {/* The padding leaves room for the shadows and the tilted corners, which a scrolling box would cut off. */}
      <div
        data-pile
        className="-mx-6 overflow-x-auto overflow-y-hidden px-6 pt-7 pb-6 [scrollbar-width:none] max-[760px]:-mx-4 max-[760px]:px-4"
      >
        <ul
          ref={list}
          aria-label={`${title} favourites`}
          className="m-0 grid list-none p-0"
          style={{ width: open ? Math.max(row, last * step + width) : row }}
          onPointerMove={(e) => {
            if (e.pointerType !== 'mouse' || !last || (!open && indexOf(e.target) < 0)) return;
            setOpen(true);
            setFront(watchAt(e.clientX));
          }}
          onPointerLeave={(e) => e.pointerType === 'mouse' && close()}
          onPointerDown={(e) => (touch.current = e.pointerType !== 'mouse')}
          onClickCapture={(e) => {
            const i = indexOf(e.target);
            const heart = (e.target as Element).closest('[aria-pressed]');
            if (!touch.current || !last || i < 0 || (i === top && (open || heart)) || (open && !overlap)) return;
            e.stopPropagation();
            setOpen(true);
            setFront(open ? i : 0);
          }}
          onFocus={(e) => {
            if (!last || !e.target.matches(':focus-visible')) return;
            setOpen(true);
            setFront(indexOf(e.target));
          }}
          onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && close()}
        >
          {watches.map(({ id, card }, i) => {
            const depth = Math.min(i, TILTS.length - 1);
            const place: CSSProperties = {
              width,
              zIndex: watches.length - Math.abs(i - top),
              transform: open
                ? `translateX(${i * step}px)`
                : `translate(${depth * width * 0.09}px, ${depth * 1.5}px) rotate(${TILTS[depth]}deg)`,
            };
            return (
              <li
                key={id}
                data-watch={id}
                // Only the label of the picture in front can be read.
                data-behind={(open ? overlap && i !== top : i > 0) || undefined}
                className={cn(
                  'relative origin-[50%_36%] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] [grid-area:1/1]',
                  'motion-reduce:transition-none',
                )}
                style={place}
              >
                {card}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
