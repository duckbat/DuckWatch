// The curves of public/wave.svg, each 180px wide: the four heights that shape it. Change them together.
const waveWidth = 720;
const curves = [
  [20, 4, 4, 20],
  [20, 36, 37, 24],
  [24, 11, 3, 13],
  [13, 23, 36, 20],
];

/** Where the footer's back wave lies compared to the front one. */
export const backWave = { shift: 230, rise: 12 };

/** Height of the front wave, in pixels below the footer's top. The waves are laid out from the middle of the page. */
export function waveAt(x: number, pageWidth: number) {
  const inWave = (((x - (pageWidth - waveWidth) / 2) % waveWidth) + waveWidth) % waveWidth;
  const [a, b, c, d] = curves[Math.min(3, Math.floor(inWave / 180))];
  const t = (inWave % 180) / 180;
  const u = 1 - t;
  return a * u ** 3 + 3 * b * u * u * t + 3 * c * u * t * t + d * t ** 3;
}

/** Runs `draw` on every frame while the element is in view, with the seconds since the last one. Returns a stop. */
export function animateInView(element: Element, draw: (seconds: number) => void) {
  let frame = 0;
  let last = 0;
  function next(now: number) {
    frame = requestAnimationFrame(next);
    draw(Math.max(0, Math.min(0.05, (now - last) / 1000)));
    last = now;
  }
  const watcher = new IntersectionObserver(
    ([entry]) => {
      cancelAnimationFrame(frame);
      if (!entry.isIntersecting) return;
      last = performance.now();
      frame = requestAnimationFrame(next);
    },
    { rootMargin: '100px' },
  );
  watcher.observe(element);
  return () => {
    cancelAnimationFrame(frame);
    watcher.disconnect();
  };
}
