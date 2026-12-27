'use client';

const DURATION_MS = 1000;
/** From its lower left corner up to the right, in degrees above the horizontal. */
const ANGLE = 52;
/** For a label as wide as a phone, which would otherwise cover the watch above it on its way out. */
const WIDE_ANGLE = 24;

/** A picture of an element as it is now, in its size. */
export function copyOf(element: HTMLElement): HTMLElement {
  const { width, height } = element.getBoundingClientRect();
  const copy = element.cloneNode(true) as HTMLElement;
  // Without an older label that is still on its way off.
  for (const old of copy.querySelectorAll('[inert]')) old.remove();
  Object.assign(copy.style, { width: `${width}px`, height: `${height}px`, margin: '0' });
  return copy;
}

const box = (className: string, parent: HTMLElement) => {
  const element = document.createElement('div');
  element.className = `absolute top-0 left-0 origin-top-left ${className}`;
  parent.appendChild(element);
  return element;
};

/**
 * Sticks the copy of an old label over the new one, and peels it off. A line moves across it: ahead of the line the
 * label still sticks, and the part that has come loose lies folded over it, so its back shows mirrored in the line.
 * Only transforms move, because Chrome skips frames of a moving clip-path. Returns how to take it away at once.
 */
export function peelOff(sticker: HTMLElement, label: HTMLElement, delay = 0): () => void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const [w, h] = [parseFloat(sticker.style.width), parseFloat(sticker.style.height)];
  const degrees = w > innerWidth / 2 ? WIDE_ANGLE : ANGLE;
  const angle = (degrees * Math.PI) / 180;
  const [dx, dy] = [Math.cos(angle), -Math.sin(angle)];
  // How far along that direction the line starts and ends: at the lower left and the upper right corner.
  const line = [h * dy, w * dx];
  const far = Math.ceil(w + h);

  const layer = box('pointer-events-none z-10', label);
  layer.ariaHidden = 'true';
  layer.inert = true;
  Object.assign(layer.style, { width: `${w}px`, height: `${h}px` });

  const timing = {
    duration: DURATION_MS,
    delay,
    easing: 'cubic-bezier(0.55, 0.05, 0.45, 0.95)',
    fill: 'both',
  } as const;
  const move = (element: HTMLElement, at: (along: number) => string) =>
    element.animate({ transform: line.map(at) }, timing);
  const shift = (along: number) => `translate(${along * dx}px, ${along * dy}px)`;

  /** Everything ahead of the line. What is in it stays where it is on the label. */
  const ahead = (parent: HTMLElement) => {
    const pane = box('overflow-hidden', parent);
    Object.assign(pane.style, { width: `${far}px`, height: `${2 * far}px` });
    move(pane, (along) => `${shift(along)} rotate(${-degrees}deg) translateY(${-far}px)`);
    const still = box('', pane);
    move(still, (along) => `translateY(${far}px) rotate(${degrees}deg) ${shift(-along)}`);
    return still;
  };

  ahead(layer).appendChild(sticker);

  const shadow = box('size-full [filter:drop-shadow(-3px_6px_6px_rgb(60_44_20/0.28))]', layer);
  const back = box('overflow-hidden bg-[#fbfaf6]', ahead(shadow));
  Object.assign(back.style, { width: `${w}px`, height: `${h}px` });
  const mirror = `matrix(${1 - 2 * dx * dx}, ${-2 * dx * dy}, ${-2 * dx * dy}, ${1 - 2 * dy * dy}, 0, 0)`;
  move(back, (along) => `${shift(2 * along)} ${mirror}`);
  // Bent round where it comes loose: dark in the bend, then a gleam.
  const bend = box(
    'w-[260px] bg-[linear-gradient(90deg,rgb(90_74_44/0.42),rgb(90_74_44/0.1)_9px,rgb(255_255_255/0.95)_20px,rgb(120_100_66/0.13)_44px,rgb(120_100_66/0.05)_120px,transparent)]',
    back,
  );
  bend.style.height = `${2 * far}px`;
  move(bend, (along) => `${shift(along)} rotate(${180 - degrees}deg) translateY(${-far}px)`);

  // Once it is off, it is taken away.
  const gone = layer.animate(
    { transform: ['none', 'none', 'translate(26px, -34px) rotate(5deg)'], opacity: [1, 1, 0], offset: [0, 0.72, 1] },
    { ...timing, duration: DURATION_MS * 1.18, easing: 'linear' },
  );
  gone.onfinish = () => layer.remove();
  return () => layer.remove();
}
