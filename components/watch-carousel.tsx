'use client';
import { useEffect, useRef } from 'react';
import type { Model } from '../lib/market';
import { splitName } from '../lib/watch-name';
import { artFrames } from './art-frames';
import { FavoriteButton } from './favorites';
import MuseumLabel from './museum-label';
import WatchCanvas from './watch-canvas';

/** Distance between two cards, in card widths. */
const STEP = 1.17;
const DRAG_PX = 6;
const SETTLE_MS = 140;

// Kept while the site is open: Back zooms out to the same card in the same place of the row.
let lastPlace = -2;
let entered = false;

const mod = (x: number, n: number) => ((x % n) + n) % n;
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));

/** Moves the row until `signal` stops it. Places are counted in cards: at place 2 the third card is in the middle. */
function runRow(row: HTMLElement, slider: HTMLInputElement, signal: AbortSignal) {
  const count = row.children.length;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let place = lastPlace;
  let target = Math.round(place);
  let lean = 0;
  let leanSpeed = 0;
  let frame = 0;
  let before = 0;
  let settling: ReturnType<typeof setTimeout> | undefined;
  let drag: { x: number; from: number; at: number; speed: number; moved: boolean } | null = null;
  let dragged = false;
  let sliding = false;

  const show = () => {
    lastPlace = place;
    [...(row.children as HTMLCollectionOf<HTMLElement>)].forEach(({ style }, i) => {
      const d = mod(i - place + count / 2, count) - count / 2;
      const far = Math.abs(d);
      style.transform = `translate(${(d * STEP - 0.5) * 100}%, ${d * d * 4}px) rotate(${d * 1.1 + lean}deg)`;
      // Gone before it jumps to the other end of the row.
      style.opacity = String(clamp((count / 2 - far) * 1.5, 0, 1));
      style.setProperty('--side', clamp(-d / 2.5, -1, 1).toFixed(2));
      style.setProperty('--near', Math.max(0.5, 1 - far * 0.22).toFixed(2));
    });
    const at = mod(place, count);
    if (!sliding) slider.value = String(at > count - 0.5 ? 0 : at);
    const middle = row.children[Math.round(at) % count] as HTMLElement | undefined;
    slider.setAttribute('aria-valuetext', middle?.dataset.name ?? '');
  };

  const tick = (now: number) => {
    // In short steps, so a slow device drops frames and not the pace.
    const steps = Math.ceil(clamp(now - before, 1, 200) / 8);
    const dt = clamp(now - before, 1, 200) / 1000 / steps;
    before = now;
    for (let i = 0; i < steps; i++) {
      const step = (target - place) * (1 - Math.exp(-dt * (drag ? 22 : 6.5)));
      place += step;
      // A spring pulls the canvases upright; a little too soft, so they rock when the row stops.
      leanSpeed += ((clamp((step / dt) * -1.9, -9, 9) - lean) * 150 - leanSpeed * 14) * dt;
      lean += leanSpeed * dt;
    }
    const resting = !drag && Math.abs(target - place) < 0.0005 && Math.abs(lean) + Math.abs(leanSpeed) < 0.02;
    if (resting) {
      place = target;
      lean = leanSpeed = 0;
    }
    show();
    frame = resting ? 0 : requestAnimationFrame(tick);
  };
  const moveTo = (to: number) => {
    target = to;
    if (reduced.matches) {
      place = target;
      show();
    } else if (!frame) {
      before = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };
  const settleSoon = () => {
    clearTimeout(settling);
    settling = setTimeout(() => !drag && !sliding && moveTo(Math.round(target)), SETTLE_MS);
  };
  const cardStep = () => (row.firstElementChild as HTMLElement).offsetWidth * STEP;

  const drop = (e: PointerEvent) => {
    if (!drag) return;
    const { moved, speed, at } = drag;
    drag = null;
    if (!moved) return;
    dragged = true;
    // A hand that stopped before letting go does not throw the row.
    const thrown = e.timeStamp - at < 80 ? clamp(speed * 0.22, -3, 3) : 0;
    moveTo(Math.round(target + thrown));
  };
  row.addEventListener(
    'pointerdown',
    (e) => {
      dragged = false;
      if (e.button === 0) drag = { x: e.clientX, from: target, at: e.timeStamp, speed: 0, moved: false };
    },
    { signal },
  );
  row.addEventListener(
    'pointermove',
    (e) => {
      if (!drag) return;
      if (!(e.buttons & 1)) return drop(e);
      const dx = e.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(dx) < DRAG_PX) return;
        drag.moved = true;
        row.setPointerCapture(e.pointerId);
      }
      const to = drag.from - dx / cardStep();
      const speed = (to - target) / Math.max(0.001, (e.timeStamp - drag.at) / 1000);
      drag.speed = drag.speed * 0.6 + speed * 0.4;
      drag.at = e.timeStamp;
      moveTo(to);
    },
    { signal },
  );
  row.addEventListener('pointerup', drop, { signal });
  row.addEventListener('pointercancel', drop, { signal });
  row.addEventListener('dragstart', (e) => e.preventDefault(), { signal });
  row.addEventListener(
    'click',
    (e) => {
      // Letting go of the row over a card must not open it. A keyboard click has no detail and never follows a drag.
      if (dragged && e.detail) e.stopPropagation();
      dragged = false;
    },
    { capture: true, signal },
  );
  row.addEventListener(
    'wheel',
    (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      // Otherwise the browser takes a sideways swipe for Back.
      e.preventDefault();
      moveTo(target + e.deltaX / cardStep());
      settleSoon();
    },
    { passive: false, signal },
  );
  row.addEventListener(
    'focusin',
    (e) => {
      const focused = e.target as HTMLElement;
      const i = [...row.children].findIndex((card) => card.contains(focused));
      // The shorter way round.
      if (focused.matches(':focus-visible')) moveTo(target + mod(i - target + count / 2, count) - count / 2);
    },
    { signal },
  );

  slider.addEventListener(
    'input',
    () => {
      // Within the same turn, so the row runs past every card in between.
      moveTo(Math.floor((target + 0.5) / count) * count + Number(slider.value));
      settleSoon();
    },
    { signal },
  );
  slider.addEventListener('pointerdown', () => (sliding = true), { signal });
  for (const end of ['pointerup', 'pointercancel'] as const)
    slider.addEventListener(
      end,
      () => {
        sliding = false;
        settleSoon();
      },
      { signal },
    );
  slider.addEventListener(
    'keydown',
    (e) => {
      const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
      if (!by) return;
      e.preventDefault();
      moveTo(Math.round(target) + by);
    },
    { signal },
  );

  show();
  if (!entered) {
    // It glides in the first time it is seen, which shows that it moves.
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        entered = true;
        seen.disconnect();
        moveTo(0);
      },
      { threshold: 0.4 },
    );
    seen.observe(row);
    signal.addEventListener('abort', () => seen.disconnect());
  }
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    clearTimeout(settling);
  });
}

type Props = {
  label: string;
  models: Model[];
  onOpen: (m: Model) => void;
};

/** An endless row of canvases in different frames, on a shallow arc. They lean into the movement and rock back upright when it stops. */
export default function WatchCarousel({ label, models, onOpen }: Props) {
  const row = useRef<HTMLUListElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const ids = models.map((m) => m.id).join();
  useEffect(() => {
    const running = new AbortController();
    runRow(row.current!, slider.current!, running.signal);
    return () => running.abort();
  }, [ids]);
  return (
    <div>
      <ul
        ref={row}
        aria-label={label}
        className="relative left-1/2 m-0 h-[585px] w-screen -translate-x-1/2 cursor-grab touch-pan-y list-none p-0 select-none active:cursor-grabbing max-[760px]:h-[490px]"
      >
        {models.map((m, i) => (
          <li
            key={m.id}
            data-name={`${m.brand} ${splitName(m).title}`}
            className="absolute top-8 left-1/2 w-[300px] origin-[50%_80%] will-change-transform max-[760px]:w-[232px]"
          >
            <button
              type="button"
              className="group block w-full rounded-xl p-0 text-left focus-visible:outline-offset-[14px]"
              onClick={() => onOpen(m)}
            >
              <WatchCanvas
                model={m}
                frame={artFrames[i % artFrames.length]}
                className="h-[364px] origin-bottom transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.03] motion-reduce:transition-none max-[760px]:h-[282px]"
              />
              <MuseumLabel model={m} className="mt-7 w-[calc(100%-40px)] opacity-(--near)">
                Ref. {m.reference}
                {m.nickname && ` · ${m.nickname}`}
              </MuseumLabel>
            </button>
            <FavoriteButton modelId={m.id} className="top-[394px] -right-2 max-[760px]:top-[312px]" />
          </li>
        ))}
      </ul>
      <div className="relative mx-auto mt-3 max-w-[520px]">
        <div aria-hidden className="absolute inset-x-2 top-1/2 flex h-1.5 -translate-y-1/2 justify-between">
          <span className="absolute inset-x-0 top-1/2 h-px bg-[#d9d6cf]" />
          {models.map((m) => (
            <span key={m.id} className="w-px bg-[#d9d6cf]" />
          ))}
        </div>
        <input
          ref={slider}
          type="range"
          min={0}
          max={models.length - 1}
          step={0.01}
          defaultValue={0}
          aria-label={`Move through ${label.toLowerCase()}`}
          className="relative block h-8 w-full cursor-grab appearance-none rounded-full border-0 bg-transparent p-0 active:cursor-grabbing [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-accent-strong [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-accent-strong"
        />
      </div>
    </div>
  );
}
