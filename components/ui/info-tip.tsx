'use client';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Info } from 'lucide-react';
import { cn, infoTip as s } from './styles';

/** Room for the page header and the tooltip under it. */
const ROOM_ABOVE = 210;

type Props = { label: string; className: string; children: ReactNode };

/**
 * An "i" in the corner that `className` places it in. Its tooltip shows on hover, focus or a tap, as wide as the nearest
 * positioned parent allows: over that parent, so it covers nothing in it, or inside it when there is no room above.
 */
export default function InfoTip({ label, className, children }: Props) {
  const [side, setSide] = useState<'above' | 'below' | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const id = useId();
  const show = () => setSide(ref.current!.getBoundingClientRect().top > ROOM_ABOVE ? 'above' : 'below');
  const hide = () => setSide(null);
  useEffect(() => {
    if (!side) return;
    // Safari does not focus a button that is tapped, so leaving the button is not enough to close it there.
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && hide();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && hide();
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [side]);
  return (
    <span ref={ref} onMouseEnter={show} onMouseLeave={hide}>
      <button
        type="button"
        className={cn(s.button, className)}
        aria-label={label}
        aria-describedby={side ? id : undefined}
        onFocus={show}
        onBlur={hide}
        onClick={show}
      >
        <Info size={15} strokeWidth={2.2} aria-hidden />
      </button>
      {side && (
        <span
          id={id}
          role="tooltip"
          className={cn(s.tip, side === 'above' ? 'bottom-[calc(100%-12px)]' : 'top-[42px]')}
        >
          {children}
        </span>
      )}
    </span>
  );
}
