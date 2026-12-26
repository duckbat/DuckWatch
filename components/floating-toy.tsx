'use client';
import { useEffect, useRef } from 'react';
import { cn } from './ui';
import { animateInView, backWave, waveAt } from './waves';

const size = 62;

type Toy = {
  src: string;
  /** How much of the picture's height is above the water at rest. */
  waterline: number;
  /** Pixels a second; below zero it goes to the left. */
  speed: number;
  /** Where it starts, in pixels from the middle of the page. */
  start: number;
  /** Half the length that lies on the water: a long hull evens out the slope of the waves. */
  reach: number;
  /** How hard it follows the hand. A lower number feels heavier. */
  pull: number;
  water: (x: number, pageWidth: number) => number;
};

const toys = {
  duck: { src: '/logo.webp', waterline: 0.84, speed: 30, start: 134, reach: 12, pull: 170, water: waveAt },
  sailboat: {
    src: '/sailboat.webp',
    waterline: 0.9,
    speed: -20,
    start: -190,
    reach: 22,
    pull: 110,
    // Sails on the back wave. Where the front one is higher it rises with that, or its hull would be hidden.
    water: (x, width) => Math.min(waveAt(x - backWave.shift, width) - backWave.rise, waveAt(x, width)),
  },
} satisfies Record<string, Toy>;

// Pixels and seconds.
const gravity = 1400;
const buoyancy = 35; // depth at which the water pushes up with twice the toy's weight
const topSpeed = 1300; // a harder throw would only blur past
const riseSpeed = 330; // thrown up, it jumps a little and no more
const highest = 60; // how far it can be lifted out of the water
const step = 1 / 120;

/** A gold toy that floats along the footer's waves. It can be picked up, dropped and thrown. */
export default function FloatingToy({ name, className }: { name: keyof typeof toys; className?: string }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const toyRef = useRef<HTMLImageElement>(null);
  const { src, waterline } = toys[name];

  useEffect(() => {
    const layer = layerRef.current;
    const image = toyRef.current;
    if (!layer || !image) return;
    const { speed, start, reach, pull, water: waterAt }: Toy = toys[name];
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    // x is the toy's middle; y is its waterline, below the footer's top.
    let x = layer.clientWidth / 2 + start;
    let y = waterAt(x, layer.clientWidth);
    let vx = 0;
    let vy = 0;
    let angle = 0;
    let spin = 0;
    let time = 0;
    let held: { id: number; clientX: number; clientY: number; dx: number; dy: number } | null = null;

    function move(width: number, hand: { x: number; y: number } | null) {
      time += step;
      const swell = calm.matches ? 0 : Math.sin(time * 2.1) * 2.5;
      const water = waterAt(x, width) + swell;
      const slope = (waterAt(x + reach, width) - waterAt(x - reach, width)) / (2 * reach);
      const depth = y - water;
      const wet = Math.min(1, Math.max(0, 0.5 + depth / (2 * buoyancy)));

      let ax = 0;
      let ay = gravity - gravity * 2 * wet;
      if (wet) {
        ax += ((calm.matches ? 0 : speed) - vx) * 1.5 * wet;
        ay -= (2.4 + 0.03 * Math.abs(vy)) * vy * wet;
      }
      // Held on a spring instead of stuck to the hand, so it feels heavy and keeps its speed when let go.
      if (hand) {
        ax = (hand.x - x) * pull - vx * 1.3 * Math.sqrt(pull);
        ay = (hand.y - y) * pull - vy * 1.3 * Math.sqrt(pull) + gravity * 0.6;
      }
      vx += ax * step;
      vy += ay * step;
      const tooFast = Math.hypot(vx, vy) / topSpeed;
      if (!hand && tooFast > 1) {
        vx /= tooFast;
        vy /= tooFast;
      }
      if (!hand) vy = Math.max(vy, -riseSpeed);
      x += vx * step;
      y += vy * step;

      const floating = !hand && wet > 0;
      const lean = floating ? Math.atan(slope) : Math.max(-0.6, Math.min(0.6, vx * 0.0009));
      spin += ((lean - angle) * (floating ? 45 : 70) - spin * (floating ? 3.5 : 7)) * step;
      angle += spin * step;

      const deepest = water + 110;
      if (y > deepest) {
        y = deepest;
        vy = Math.min(0, vy);
      }
      // Past the edge it is heading for, it comes back from the other side. Thrown off the wrong way, it floats back in.
      const ahead = speed > 0 ? x : width - x;
      if (ahead > width + size) {
        const back = speed > 0 ? -size / 2 : width + size / 2;
        y += waterAt(back, width) - waterAt(x, width);
        x = back;
      } else if (ahead < -size) {
        x = speed > 0 ? -size : width + size;
        vx = 0;
      }
    }

    let behind = 0;
    const stop = animateInView(layer.parentElement!, (seconds) => {
      const box = layer.getBoundingClientRect();
      let hand = null;
      if (held) {
        const handX = Math.min(box.width - 20, Math.max(20, held.clientX - box.left - held.dx));
        const handY = held.clientY - box.top - held.dy;
        const water = waterAt(handX, box.width);
        // Pulls back harder the higher it is lifted, like something too heavy to raise further.
        const lift = highest * (1 - Math.exp(-Math.max(0, water - handY) / highest));
        hand = { x: handX, y: Math.max(handY, water - lift) };
      }
      behind += seconds;
      for (; behind >= step; behind -= step) move(box.width, hand);
      image.style.transform = `translate(${x + size / 2}px, ${y - size * waterline}px) rotate(${angle}rad)`;
    });

    const listeners = new AbortController();
    const { signal } = listeners;
    image.addEventListener(
      'pointerdown',
      (e) => {
        if (held || e.button !== 0) return;
        const box = layer.getBoundingClientRect();
        image.setPointerCapture(e.pointerId);
        held = {
          id: e.pointerId,
          clientX: e.clientX,
          clientY: e.clientY,
          dx: e.clientX - box.left - x,
          dy: e.clientY - box.top - y,
        };
      },
      { signal },
    );
    image.addEventListener(
      'pointermove',
      (e) => {
        if (held?.id !== e.pointerId) return;
        held.clientX = e.clientX;
        held.clientY = e.clientY;
      },
      { signal },
    );
    image.addEventListener(
      'lostpointercapture',
      (e) => {
        if (held?.id === e.pointerId) held = null;
      },
      { signal },
    );
    return () => {
      stop();
      listeners.abort();
    };
  }, [name, waterline]);

  return (
    // Cut off at the sides only, so leaving the page does not make it wider.
    <div ref={layerRef} className={cn('pointer-events-none absolute inset-x-0 top-0 h-0 overflow-x-clip', className)}>
      <img
        ref={toyRef}
        className="pointer-events-auto absolute top-0 max-w-none cursor-grab touch-none select-none will-change-transform active:cursor-grabbing"
        style={{ left: -size, transformOrigin: `50% ${waterline * 100}%` }}
        src={src}
        width={size}
        height={size}
        alt=""
        draggable={false}
      />
    </div>
  );
}
