'use client';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '../ui/styles';
import { movementCaption as s } from './styles';

type Props = {
  title: string;
  text: ReactNode;
  /** Leaves out the text on a phone, to make room. */
  short?: boolean;
  /** Stands under the text. */
  more?: ReactNode;
  children: ReactNode;
};

/** What the movement shows, in the lower left corner of its picture, with buttons to the right. */
export default function MovementCaption({ title, text, short, more, children }: Props) {
  const [open, setOpen] = useState(false);
  const about = useRef<HTMLParagraphElement>(null);
  const [overflows, setOverflows] = useState(false);
  useLayoutEffect(() => {
    const el = about.current;
    if (!el || short) return;
    const check = () => {
      if (!matchMedia('(max-width: 760px)').matches) {
        setOverflows(false);
        return;
      }
      if (open) return;
      setOverflows(el.scrollHeight > el.clientHeight + 1);
    };
    const id = requestAnimationFrame(check);
    const sizes = new ResizeObserver(() => requestAnimationFrame(check));
    sizes.observe(el);
    return () => {
      cancelAnimationFrame(id);
      sizes.disconnect();
    };
  }, [text, short, open, title]);

  return (
    <div data-movement-caption="" className={s.caption}>
      <h2 key={title} className={s.title}>
        {title}
      </h2>
      <p
        ref={about}
        key={`${title} text`}
        className={cn(s.about, short && 'max-[760px]:hidden', !open && 'max-[760px]:line-clamp-2')}
      >
        {text}
      </p>
      {!short && (overflows || open) && (
        <button type="button" className={s.more} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? 'Less' : '…'}
        </button>
      )}
      {more}
      <div className={s.actions}>{children}</div>
    </div>
  );
}
