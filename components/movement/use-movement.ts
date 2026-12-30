import { useEffect, useEffectEvent, useState, type RefObject } from 'react';
import type { Exhibit } from '../museum/exhibits';
import type { Chapter, Part } from './movement-model';
import type { Arrival, Controls, Stage } from './movement-run';
import type { Settings } from './movement-works';
import { RUNS } from './movement-pace';

type Options = {
  exhibit: Exhibit;
  canvas: RefObject<HTMLCanvasElement | null>;
  /** What the page scrolls past to take it apart; without it, the movement has the page to itself. */
  track?: RefObject<HTMLElement | null>;
  /** A slider that shows how far it has come apart. */
  slider?: RefObject<HTMLInputElement | null>;
  /** A part pressed where parts are not looked at. */
  onPick?: (from: Arrival) => void;
  /** What such a press on another page left, to go on from there. */
  from?: Arrival;
};

/** Loads the movement once the visitor comes near, runs it on the canvas, and tells what it shows. */
export function useMovement({ exhibit, canvas, track, slider, onPick, from }: Options) {
  const pick = useEffectEvent((arrival: Arrival) => onPick?.(arrival));
  const [failed, setFailed] = useState(false);
  const [controls, setControls] = useState<Controls | null>(null);
  const [settings, setSettings] = useState(RUNS);
  const [viewed, setViewed] = useState<Part | null>(null);
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [pointed, setPointed] = useState<{ part: Part; x: number; y: number } | null>(null);
  const [stage, setStage] = useState<Stage>('whole');
  const [dial, setDial] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    const stop = new AbortController();
    // Someone who asked for less motion starts it themselves.
    const start = { ...RUNS, playing: !matchMedia('(prefers-reduced-motion: reduce)').matches };
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        import('./movement-run')
          .then(({ runMovement }) =>
            runMovement({
              exhibit,
              canvas: canvas.current!,
              track: track?.current ?? null,
              settings: start,
              from,
              signal: stop.signal,
              listeners: {
                onReady(ready) {
                  setSettings(start);
                  setControls(ready);
                },
                onPick: pick,
                onStage: setStage,
                onSide: setDial,
                onZoom: setZoomed,
                onChapter: setChapter,
                onView: setViewed,
                onPart: (part, x, y) => setPointed(part && { part, x, y }),
                onShare(share) {
                  if (slider?.current) slider.current.value = String(share);
                },
              },
            }),
          )
          .catch(() => {
            if (stop.signal.aborted) return;
            stop.abort();
            setFailed(true);
          });
      },
      { rootMargin: '100% 0px' },
    );
    near.observe(track?.current ?? canvas.current!);
    return () => {
      near.disconnect();
      stop.abort();
    };
  }, [exhibit, canvas, track, slider, from]);

  useEffect(() => controls?.set(settings), [controls, settings]);
  const change = (by: Partial<Settings>) => setSettings((s) => ({ ...s, ...by }));

  return { failed, controls, settings, change, viewed, chapter, pointed, stage, dial, zoomed };
}
