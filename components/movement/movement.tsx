'use client';
import { useRef, type KeyboardEvent as Key } from 'react';
import { ArrowUp, Maximize2 } from 'lucide-react';
import { MOVEMENT } from '../museum/exhibits';
import { forBrowser, routeUrl } from '../state/route';
import { cn, ui } from '../ui/styles';
import MovementCaption from './movement-caption';
import type { Arrival } from './movement-run';
import { movement as s } from './styles';
import { useMovement } from './use-movement';

/** Radians one press of an arrow key turns. */
const KEY_TURN = 0.2;

/**
 * A movement that comes apart into all its parts while the page scrolls past, and goes together
 * again on the way up.
 * Here it can only be turned; onOpen leads to the page where its parts can be looked at, and brings along the one that
 * was pressed.
 */
export default function Movement({ onOpen }: { onOpen: (from?: Arrival) => void }) {
  const track = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { failed, controls, chapter } = useMovement({ exhibit: MOVEMENT, canvas, track, onPick: onOpen });

  const press = (e: Key) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !e.key.match(/^Arrow(Left|Right)$/)) return;
    controls?.turn(e.key === 'ArrowLeft' ? -KEY_TURN : KEY_TURN, 0);
    e.preventDefault();
  };

  // Decoration: without it the page is whole, so a browser that cannot draw it shows no gap.
  if (failed) return null;
  return (
    <section ref={track} aria-label="Inside the calibre 3235" className={s.story}>
      <div data-movement-stage="" className={s.stage}>
        <canvas
          ref={canvas}
          role="img"
          tabIndex={0}
          onKeyDown={press}
          aria-label="The movement seen from the back. It comes apart as you scroll down. Flip it with the left and right arrow keys."
          className={cn(s.canvas, !controls && 'opacity-0')}
        />
        {controls && chapter && (
          <MovementCaption title={chapter.title} text={chapter.text}>
            <a
              href={routeUrl({ view: 'movement' })}
              aria-label="Explore the movement on a page of its own"
              onClick={(e) => {
                if (forBrowser(e)) return;
                e.preventDefault();
                onOpen();
              }}
              data-glass-control=""
              className={cn(ui.button, s.open)}
            >
              <Maximize2 size={16} aria-hidden />
              <span className="max-[760px]:hidden">Explore</span>
            </a>
          </MovementCaption>
        )}
        <button
          type="button"
          aria-label="Back to the top"
          onClick={() =>
            scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
          }
          data-glass-control=""
          className={cn(ui.button, s.up)}
        >
          <ArrowUp size={20} aria-hidden />
        </button>
      </div>
    </section>
  );
}
