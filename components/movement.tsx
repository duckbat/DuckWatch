'use client';
import { useRef, type KeyboardEvent as Key } from 'react';
import { Maximize2 } from 'lucide-react';
import MovementCaption from './movement-caption';
import type { Arrival } from './movement-run';
import { routeUrl } from './shared';
import { cn, ui } from './ui';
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
  const { failed, controls, chapter } = useMovement({ canvas, track, onPick: onOpen });

  const press = (e: Key) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !e.key.match(/^Arrow(Left|Right)$/)) return;
    controls?.turn(e.key === 'ArrowLeft' ? -KEY_TURN : KEY_TURN, 0);
    e.preventDefault();
  };

  // Decoration: without it the page is whole, so a browser that cannot draw it shows no gap.
  if (failed) return null;
  return (
    <section
      ref={track}
      aria-label="Inside a Rolex calibre 3235"
      className="relative left-1/2 h-[500vh] w-screen -translate-x-1/2"
    >
      <div className="sticky top-[70px] h-[calc(100svh-70px)] overflow-hidden max-[760px]:top-16 max-[760px]:h-[calc(100svh-64px)]">
        <canvas
          ref={canvas}
          role="img"
          tabIndex={0}
          onKeyDown={press}
          aria-label="The movement seen from the back. It comes apart as you scroll down. Flip it with the left and right arrow keys."
          className={cn(
            'size-full focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-accent-strong transition-opacity duration-700 select-none',
            !controls && 'opacity-0',
          )}
        />
        {controls && chapter && (
          <MovementCaption title={chapter.title} text={chapter.text}>
            <a
              href={routeUrl({ view: 'movement' })}
              aria-label="Explore the movement on a page of its own"
              onClick={(e) => {
                // Keep the browser's own "open in a new tab" clicks.
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                onOpen();
              }}
              className={cn(
                ui.button,
                'rounded-full border border-line bg-page px-4 max-[760px]:size-11 max-[760px]:px-0',
              )}
            >
              <Maximize2 size={16} aria-hidden />
              <span className="max-[760px]:hidden">Explore</span>
            </a>
          </MovementCaption>
        )}
      </div>
    </section>
  );
}
