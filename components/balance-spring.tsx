'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from './ui';

type Layer = {
  name: string;
  motion?: string;
  /** The picture holds its frames stacked. */
  film?: boolean;
  left?: number;
  top?: number;
  width: number;
  height: number;
};

// Running pieces of real movements, seen from straight above, each drawn from the bottom layer up.
// Their wheels are all as wide as each other. Whole-pixel sizes: a fraction of a pixel per frame would cut into the edge.
// `share` is how often each one comes up, out of 100.
const movements: { share: number; width: number; height: number; layers: Layer[] }[] = [
  // Rolex: the balance wheel swinging on its blue spring
  {
    share: 50,
    width: 96,
    height: 96,
    layers: [{ name: 'balance-wheel', width: 96, height: 96, film: true, motion: 'animate-balance' }],
  },
  // Omega: the co-axial escapement, whose wheel pushes the balance itself one way and through the fork the other.
  // The gear is a layer of its own because it needs almost a minute for one turn, far too long to store as frames.
  {
    share: 10,
    width: 130,
    height: 96,
    layers: [
      { name: 'omega-fork', left: 44, top: 28, width: 54, height: 56, film: true, motion: 'animate-omega-fork' },
      { name: 'omega-gear', left: 82, top: 22, width: 48, height: 48, motion: 'animate-omega-gear' },
      { name: 'omega-balance', width: 96, height: 96, film: true, motion: 'animate-omega-balance' },
    ],
  },
  // Patek Philippe: the gold micro-rotor turning in its circle
  {
    share: 30,
    width: 96,
    height: 96,
    layers: [
      { name: 'patek-plate', width: 96, height: 96 },
      { name: 'patek-rotor', width: 96, height: 96, motion: 'animate-rotor' },
    ],
  },
  // Rolex: the Dynapulse escapement, whose two linked wheels take turns pushing the balance through the lever.
  // The gear that drives them is a layer of its own: it looks the same again only after four swings.
  {
    share: 10,
    width: 146,
    height: 96,
    layers: [
      {
        name: 'dynapulse-gear',
        left: 102,
        top: 26,
        width: 44,
        height: 44,
        film: true,
        motion: 'animate-dynapulse-gear',
      },
      {
        name: 'dynapulse-lever',
        left: 60,
        top: 17,
        width: 64,
        height: 62,
        film: true,
        motion: 'animate-dynapulse-lever',
      },
      { name: 'dynapulse-balance', width: 100, height: 96, film: true, motion: 'animate-dynapulse-balance' },
    ],
  },
];

// What the last loader showed and where it stopped, so the next loading step can carry on with it.
let last = { at: -Infinity, piece: 0, time: 0 };
// Chosen ahead so it can load early. A visit starts with the first one, as the server cannot know a random pick.
let next = 0;
const carriesOn = () => performance.now() - last.at < 100;

/** The pieces of the loaders on the page now. */
const shown: number[] = [];

/** By chance, each as often as its share, leaving out some; -1 when none is left. */
function pick(without: number[] = []) {
  const shares = movements.map(({ share }, piece) => (without.includes(piece) ? 0 : share));
  let ticket = Math.random() * shares.reduce((sum, share) => sum + share, 0);
  return shares.findIndex((share) => (ticket -= share) < 0);
}

const url = (name: string) => `/loaders/${name}.avif`;

function fetchAhead(pieces: typeof movements) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; // it uses the small stills
  for (const { name } of pieces.flatMap(({ layers }) => layers))
    Object.assign(new Image(), { fetchPriority: 'low', src: url(name) });
}

/** For when several loaders are about to show at once. */
export const fetchLoaders = () => fetchAhead(movements);

function Movement({ piece }: { piece: number }) {
  const { width, height, layers } = movements[piece];
  return (
    <div className="relative" style={{ width, height }}>
      {layers.map(({ name, motion, film, left = 0, top = 0, ...size }) => (
        <div key={name} className={cn('absolute', film && 'overflow-hidden')} style={{ left, top, ...size }}>
          <picture>
            {film && <source media="(prefers-reduced-motion: reduce)" srcSet={url(`${name}-still`)} />}
            <img
              src={url(name)}
              alt=""
              // A loader must not slow down what it is waiting for.
              fetchPriority="low"
              className={cn(
                'w-full max-w-none',
                motion && ['motion-reduce:animate-none', !film && 'will-change-transform', motion],
              )}
            />
          </picture>
        </div>
      ))}
    </div>
  );
}

/** Loading screen: a running piece of a watch movement, picked by chance each time. */
export default function BalanceSpring({ label = 'Loading…', className }: { label?: string; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [piece, setPiece] = useState(() => (carriesOn() ? last.piece : next));
  useLayoutEffect(() => {
    // Loaders seen together each show another piece, as long as there are enough.
    const other = shown.includes(piece) ? pick(shown) : -1;
    if (other >= 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- only known once the others are on the page
      setPiece(other);
      return;
    }
    shown.push(piece);
    const box = root.current!;
    const runs = box.firstElementChild!.getAnimations({ subtree: true });
    // One loading step often follows another; fading in again would blink.
    if (carriesOn()) {
      for (const fade of box.getAnimations()) fade.finish();
      for (const run of runs) run.currentTime = last.time;
    }
    return () => {
      shown.splice(shown.indexOf(piece), 1);
      if (getComputedStyle(box).opacity === '0') return;
      last = { at: performance.now(), piece, time: Number(runs[0]?.currentTime ?? 0) };
      next = pick();
      // Have the next one ready before it is needed.
      fetchAhead([movements[next]]);
    };
  }, [piece]);
  return (
    <div
      ref={root}
      role="status"
      // Quick loads finish before it appears, so it does not flash.
      className={cn(
        'flex min-h-[60vh] animate-fade-in items-center justify-center [animation-delay:250ms] [animation-fill-mode:backwards]',
        className,
      )}
    >
      <Movement piece={piece} />
      <span className="sr-only">{label}</span>
    </div>
  );
}
