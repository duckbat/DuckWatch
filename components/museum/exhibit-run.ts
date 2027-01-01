import { Quaternion, Vector3 } from 'three';
import { loadModel } from '../movement/movement-model';
import { createScene } from '../movement/movement-scene';
import { createWorks } from '../movement/movement-works';
import { createExhibitWorks } from './exhibit-works';
import type { Exhibit } from './exhibits';
import { RUNS } from '../movement/movement-pace';

/** The highest and the lowest it can be looked at from. */
const HIGHEST = 1.45;
const LOWEST = 0.1;
/** Milliseconds after it was let go until it swings back to how it is first seen, and the milliseconds that takes. */
const REST = 5000;
const BACK = 1600;
/** It is small and full of fine teeth, so it is drawn larger than it is shown. */
const SHARPER = 2;
/** Pictures in a row that tell how quick this machine is, and the seconds one may take before they get plainer. */
const PACE = 40;
const SLOW = 0.028;
/** Seconds one takes at most on a machine that may try finer ones again, after so many quick rows of plainer ones. */
const QUICK = 0.018;
const WAIT = 10;
/** Milliseconds the model may take to load before the page goes on without it. */
const PATIENCE = 45_000;
/** Pixels a press may move and still be a press, not a drag. */
const STILL = 6;
/** Share of its card an exhibit takes, so that there is air around it. */
const FILLS = 0.78;

/** Loads an exhibit and runs it on the canvas of its card until `signal` stops it. A press on it calls `onOpen`. */
export async function runExhibit(exhibit: Exhibit, canvas: HTMLCanvasElement, onOpen: () => void, signal: AbortSignal) {
  const model = await loadModel(exhibit.model, AbortSignal.any([signal, AbortSignal.timeout(PATIENCE)]));
  if (signal.aborted) return;
  const scene = createScene(canvas, model);
  signal.addEventListener('abort', scene.dispose);
  const works = exhibit.motion ? createExhibitWorks(exhibit.motion) : createWorks(model);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  scene.fine = true;
  scene.shadow.value = 0;

  let high = exhibit.high;
  let turned = exhibit.turned;
  let before = 0;
  let frame = 0;
  let stale = true;
  let drawn = 0;
  let spent = 0;
  let wait = WAIT;
  let waits = 0;
  /** The pointer that drags it. A finger going up or down scrolls the page, so it only turns it sideways. */
  let press: { id: number; x: number; y: number; dragged: boolean } | null = null;
  /** When it was last turned by hand, and from where it swings back. */
  let left: number | null = null;
  let from: { high: number; turned: number } | null = null;
  const place = new Vector3();
  const turn = new Quaternion();

  const draw = () => {
    works.arrange(works.swing(), 0);
    for (const { part, body, coil } of scene.pieces.values()) {
      works.place(part, place, turn);
      body.position.copy(place);
      body.quaternion.copy(turn);
      coil.z = works.winds(part);
    }
    scene.root.rotation.set(high - Math.PI / 2, 0, turned);
    scene.root.position.y = -exhibit.middle * scene.root.scale.x;
    // The crown sticks out to one side, so on a narrow card the round movement sits left of centre.
    const across = canvas.clientWidth < 420 && exhibit.kind === 'movement' ? 0.85 : 0;
    scene.root.position.x = across * scene.root.scale.x;
    scene.render();
  };
  const resize = () => {
    scene.resize(canvas.clientWidth, canvas.clientHeight, devicePixelRatio * (scene.fine ? SHARPER : 1));
    const scale = (Math.min(scene.view.x, scene.view.y * 1.1) * FILLS) / exhibit.wide;
    scene.root.scale.setScalar(scale);
    // Drawn at once: a new size empties the canvas.
    draw();
  };
  const swingBack = (now: number) => {
    if (left === null || press || now - left < REST) return;
    stale = true;
    const { high: rests, turned: faces } = exhibit;
    // The short way round, however often it was turned.
    from ??= { high, turned: faces + Math.atan2(Math.sin(turned - faces), Math.cos(turned - faces)) };
    const t = calm.matches ? 1 : Math.min(1, (now - left - REST) / BACK);
    const gone = t * t * (3 - 2 * t);
    high = from.high + (rests - from.high) * gone;
    turned = from.turned + (faces - from.turned) * gone;
    if (t === 1) left = from = null;
  };
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const seconds = Math.min(0.1, (now - before) / 1000);
    before = now;
    swingBack(now);
    if (calm.matches && !stale) {
      scene.refine();
      return;
    }
    stale = false;
    if (!calm.matches) works.step(seconds, RUNS, 1, false);
    draw();
    drawn++;
    spent += seconds;
    if (drawn < PACE) return;
    const each = spent / drawn;
    drawn = spent = 0;
    if (scene.fine ? each < SLOW : each > QUICK || waits-- > 0) return;
    if (scene.fine) {
      waits = wait;
      wait *= 3;
    }
    scene.fine = !scene.fine;
    resize();
  };

  resize();
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const seen = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    before = performance.now();
    if (entry.isIntersecting) frame = requestAnimationFrame(tick);
  });
  seen.observe(canvas);

  const perPixel = () => 3.6 / canvas.clientWidth;
  canvas.style.touchAction = 'pan-y pinch-zoom';
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (press || e.button) return;
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, dragged: false };
    },
    { signal },
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (press?.id !== e.pointerId) return;
      if (!press.dragged) {
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < STILL) return;
        press.dragged = true;
        canvas.setPointerCapture(e.pointerId);
      }
      const down = e.pointerType === 'touch' ? 0 : e.clientY - press.y;
      turned += (e.clientX - press.x) * perPixel();
      high = Math.min(HIGHEST, Math.max(LOWEST, high + down * perPixel()));
      Object.assign(press, { x: e.clientX, y: e.clientY });
      stale = true;
      left = performance.now();
      from = null;
    },
    { signal },
  );
  const release = (e: PointerEvent) => {
    if (press?.id !== e.pointerId) return;
    const { dragged } = press;
    press = null;
    if (left !== null) {
      left = performance.now();
      from = null;
    }
    if (!dragged && e.type === 'pointerup') onOpen();
  };
  canvas.addEventListener('pointerup', release, { signal });
  canvas.addEventListener('pointercancel', release, { signal });
  canvas.addEventListener('pointerleave', () => press?.dragged || (press = null), { signal });
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      scene.relight();
      stale = true;
    },
    { signal },
  );
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    seen.disconnect();
  });
}
