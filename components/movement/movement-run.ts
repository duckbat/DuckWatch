import { Quaternion, Vector3 } from 'three';
import { createExhibitWorks } from '../museum/exhibit-works';
import type { Exhibit } from '../museum/exhibits';
import { createHands, nearest, type Hands } from './movement-hands';
import { loadModel, type Chapter, type Model, type Part } from './movement-model';
import { createScene } from './movement-scene';
import { createStory, LAID, liveliness, turnable, type Covered } from './movement-story';
import { createWorks, type Settings, type Works } from './movement-works';

/** How far it has come apart. */
export type Stage = 'whole' | 'apart' | 'laid';

export type Controls = {
  parts: Part[];
  /** The systems the parts belong to, in the order to list them. */
  groups: string[];
  /** Brings a part close, or with null puts it back. */
  view: (part: Part | null) => void;
  /** Turns what is in front, by radians to the right and down. */
  turn: (x: number, y: number) => void;
  set: (settings: Settings) => void;
  /** Shows the dial side or the back of what is in front. */
  face: (dial: boolean) => void;
  zoom: (by: number) => void;
  /** Moves the picture clear of what lies on its edges, in pixels. */
  cover: (sides: Covered) => void;
  /** Back to how it was first seen, at this stage. */
  reset: () => void;
  /** Goes to a stage by itself, or right to a place between whole (0) and laid out (1). */
  go: (to: Stage | number) => void;
  share: () => number;
};
/** A pressed part, and all it takes for another page to go on with the movement from the very same picture. */
export type Arrival = {
  part: Part;
  model: Model;
  hands: Hands;
  works: Works;
  share: number;
  picture: HTMLCanvasElement;
  /** Where on the screen that was. */
  box: DOMRect;
};
type Listeners = {
  onReady: (controls: Controls) => void;
  onChapter: (chapter: Chapter | null) => void;
  /** The part that is close, once it changes. */
  onView: (part: Part | null) => void;
  onStage: (stage: Stage) => void;
  /** Whether what is in front shows its dial side. */
  onSide: (dial: boolean) => void;
  /** A part was pressed where the movement can only be turned. */
  onPick: (from: Arrival) => void;
  /** Whether the picture is larger than it was, and so lies behind the text. */
  onZoom: (zoomed: boolean) => void;
  /** The part under the pointer, and where to write its name. */
  onPart: (part: Part | null, x: number, y: number) => void;
  /** How far it is coming apart, from 0 to 1, whenever that changes. */
  onShare: (share: number) => void;
};
export type MovementOptions = {
  canvas: HTMLCanvasElement;
  /**
   * What the page scrolls past to take the movement apart. The movement can then only be turned.
   * Without it, it has the page to itself: it comes apart by `go`, and its parts can be looked at.
   */
  track: HTMLElement | null;
  exhibit: Exhibit;
  settings: Settings;
  from?: Arrival;
  listeners: Listeners;
  signal: AbortSignal;
};

/** Where each stage is best seen. */
const STAGES: Record<Stage, number> = { whole: 0, apart: 0.49, laid: 1 };
const stageAt = (share: number): Stage => (share < 0.08 ? 'whole' : share < 0.6 ? 'apart' : 'laid');
/** How much further two fingers swiping on a trackpad spin it than a drag turns it: one long swipe is a full turn. */
const SWIPE = 2.4;
/** How much further it spins than two fingers twist, which cannot go far. */
const TWIST = 2;
/** Radians two fingers have to twist, or how much they have to spread, before it is clear which of the two they mean. */
const TWISTS = 0.12;
const SPREADS = 1.12;
/** Pixels of scrolling that take it apart completely, on a page of its own. */
const SCROLLS = 3400;
/** How far it may have come apart and still be turned about like one piece. */
const ONE_PIECE = 0.15;
/** Seconds it needs to come apart. */
const TRAVELS = 3.2;
/** Share of the room it takes: on a page of its own, and as part of a longer one. */
const ALONE = 0.76;
const AMONG = 0.6;
/** Seconds it takes from the one to the other when it comes from there. */
const ARRIVES = 0.9;
/** Seconds until it is dark, or light again. */
const DUSK = 0.7;
/** Pictures drawn in a row that tell how quick this machine is, and the seconds each may take for finer ones, or at all. */
const PACE = 30;
const QUICK = 0.02;
const SLOW = 0.03;
/** After finer ones were too slow: how many quick rows of pictures until it tries them again, each time three times as many. */
const WAITS = 8;
/** Milliseconds the model may take to load before the page goes on without it. */
const PATIENCE = 45_000;
/** Pixels a press may move and still be a press, not a drag. */
const STILL = 6;
/** Milliseconds without a wheel after which a gesture is over. */
const ENDS = 250;
/** Pixels in a line, for a wheel that counts in lines. */
const LINE = 16;

/** Loads the model and runs it on the canvas until `signal` stops it. */
export async function runMovement({ canvas, track, exhibit, settings, from, listeners, signal }: MovementOptions) {
  const { onReady, onChapter, onPick, onView, onStage, onSide, onZoom, onPart, onShare } = listeners;
  const model =
    from?.model ?? (await loadModel<Model>(exhibit.model, AbortSignal.any([signal, AbortSignal.timeout(PATIENCE)])));
  if (signal.aborted) return;
  const scene = createScene(canvas, model);
  signal.addEventListener('abort', scene.dispose);
  const { motion } = exhibit;
  const story = createStory(scene, model, motion && exhibit);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const hands = from?.hands ?? createHands(motion ? 0 : undefined);
  const works = from?.works ?? (motion ? createExhibitWorks(motion) : createWorks(model));
  /** How much of the way from its place on the other page is left, and how much lower it was there. */
  let arriving = from && !calm.matches ? 1 : 0;
  const lower = from ? from.box.top - canvas.getBoundingClientRect().top : 0;
  /** How far apart it is; -1 before it is first seen. */
  let share = -1;
  let wanted = from?.share ?? 0;
  let before = 0;
  let frame = 0;
  let visible = false;
  let stale = true;
  let chapter: Chapter | null = null;
  let stage: Stage | null = null;
  let zoomed = false;
  let dial = false;
  const covered: Covered = { top: 0, corner: 0, right: 0, bottom: 0 };
  let covers: Covered = { ...covered };
  let trip: { from: number; to: number; done: number; takes: number } | null = null;
  let named: Part | null = null;
  /** Where the mouse has moved to since the last frame. */
  let over: { x: number; y: number } | null = null;
  /** sideways: the way its drag set off. The movement only goes that way until it is let go. */
  let press: { id: number; x: number; y: number; dragged: boolean; sideways: boolean } | null = null;
  /** Fingers on the canvas. */
  const fingers = new Map<number, { x: number; y: number }>();
  let ignores = 0;
  let drawn = 0;
  let spent = 0;
  let waits = 0;
  let waitsNext = WAITS;
  /** How the movement was turned in the last frame, and how fast it was turning about its axis. */
  const held = hands.whole.clone();
  let heldSpun = hands.spun;
  const turned = new Quaternion();
  const down = new Vector3();
  const axle = new Vector3();
  let spin = 0;

  const target = () => {
    if (!track) return wanted;
    // The canvas sticks below the header while the track moves past it.
    const past = canvas.getBoundingClientRect().top - track.getBoundingClientRect().top;
    return Math.min(1, Math.max(0, past / (track.clientHeight - canvas.clientHeight)));
  };
  const view = (part: Part | null) => {
    if (part === hands.part) return;
    trip = null;
    hands.take(part);
    hands.unzoom();
    name(null);
    onView(part);
  };
  const name = (part: Part | null, x = 0, y = 0) => {
    if (part || named) onPart(part, x, y);
    named = part;
  };
  /** A point of the canvas in millimetres from its middle, as if nothing were zoomed. */
  const onPage = (x: number, y: number) => {
    const { scale, x: aside, y: up } = story.frame;
    return [
      ((x / canvas.clientWidth - 0.5) * scene.view.x + aside) / scale,
      ((0.5 - y / canvas.clientHeight) * scene.view.y + up) / scale,
    ] as const;
  };
  const partAt = (x: number, y: number) => {
    if (hands.part || share < LAID[1]) return scene.partAt(x, y);
    // Lying apart, the smallest screws can be hit beside them too.
    const [px, py] = onPage(x, y);
    const { zoom } = hands;
    return story.partAt(zoom.x + px / zoom.by, zoom.y + py / zoom.by);
  };
  const enlarge = (by: number, x: number, y: number, atOnce: boolean) => {
    const now = performance.now();
    if (atOnce && now < ignores) {
      ignores = now + ENDS;
      return;
    }
    if (hands.putsBack(by)) {
      // What is left of this gesture does not go on to zoom the movement.
      ignores = now + ENDS;
      fingers.clear();
      return view(null);
    }
    hands.enlarge(by, ...onPage(x, y), scene.view.x, scene.view.y, atOnce);
    stale = true;
  };
  /** Pushes a zoomed picture aside by this many pixels. */
  const shift = (x: number, y: number) => {
    const perPixel = scene.pixel / story.frame.scale;
    hands.shift(x * perPixel, -y * perPixel, scene.view.x, scene.view.y);
    stale = true;
  };
  const turn = (x: number, y: number) => {
    hands.turn(x, y);
    stale = true;
  };
  /** Spins what is in front in place, by radians anticlockwise as the visitor sees it. */
  const spinBy = (angle: number) => {
    // Fingers that slip on a trackpad while one drags do not mean to spin it.
    if (press) return;
    hands.spin(angle * story.side(share, hands), calm.matches);
    stale = true;
  };
  /** What two fingers have done since they came down, and which of the two they turned out to mean. */
  const pair = { twist: 0, spread: 1, means: '' as '' | 'twist' | 'spread' };
  const pairDown = () => Object.assign(pair, { twist: 0, spread: 1, means: '' });
  /** angle: radians clockwise. Returns whether they spin something. */
  const pairMoves = (angle: number, spread: number) => {
    pair.twist += angle;
    pair.spread *= spread;
    if (!pair.means) {
      if (Math.abs(pair.twist) > TWISTS) pair.means = 'twist';
      else if (Math.max(pair.spread, 1 / pair.spread) > SPREADS) pair.means = 'spread';
    }
    const spins = pair.means === 'twist' && canSpin();
    if (spins) spinBy(-angle * TWIST);
    return spins;
  };
  const pairUp = () => {
    if (pair.means === 'twist' && canSpin() && !calm.matches) hands.fling();
    pairDown();
  };
  const canTurn = () => !!hands.part || turnable(share) > 0.5;
  /** On a page of its own the movement only turns and flips; there it is the parts that spin. */
  const canSpin = () => !!hands.part || (!!track && canTurn());
  /** The surface follows the finger: across the picture is a little more than half a turn. */
  const perPixel = () => 3.6 / Math.min(canvas.clientWidth, canvas.clientHeight) / hands.zoom.by;

  /** Draws finer pictures as long as the machine is quick enough for them. */
  const pace = (seconds: number) => {
    drawn++;
    spent += seconds;
    if (drawn < PACE) return;
    const each = spent / drawn;
    drawn = spent = 0;
    if (scene.fine ? each < SLOW : each > QUICK || waits-- > 0) return;
    if (scene.fine) {
      waits = waitsNext;
      waitsNext *= 3;
    }
    scene.fine = !scene.fine;
    resize();
  };

  /** Lets the rotor fall and swing as the movement turns. */
  const swingRotor = (seconds: number) => {
    story.axis(share, axle);
    if (hands.hasRolled()) {
      // The weight stays where it hangs.
      held.multiply(turned.setFromAxisAngle(axle, Math.PI));
      works.rollRotor();
    }
    turned.copy(held).invert().multiply(hands.whole);
    held.copy(hands.whole);
    const about = turned.x * axle.x + turned.y * axle.y + turned.z * axle.z;
    const now = seconds ? (2 * about * Math.sign(turned.w || 1) + nearest(hands.spun - heldSpun)) / seconds : 0;
    heldSpun = hands.spun;
    const spun = now - spin;
    spin = now;
    if (hands.part || !liveliness(share)) {
      works.stopRotor();
      // On the page its angle does not show: it gets ready to hang when the movement is whole again.
      if (share >= LAID[1]) works.hangRotor(story.falls(0, hands, down));
      return false;
    }
    return works.swingRotor(seconds, settings, story.falls(share, hands, down), spun, calm.matches);
  };
  const draw = () => {
    story.show(share, works, hands);
    const left = arriving * arriving * (3 - 2 * arriving);
    story.aim(share, hands, covered, track ? AMONG : ALONE + (AMONG - ALONE) * left, lower * left);
    scene.render();
  };
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const seconds = Math.min(0.1, (now - before) / 1000);
    before = now;
    if (trip) {
      trip.done = Math.min(1, trip.done + (calm.matches ? 1 : seconds / trip.takes));
      const t = trip.done;
      wanted = trip.from + (trip.to - trip.from) * t * t * (3 - 2 * t);
      if (t === 1) trip = null;
    }
    const to = target();
    // A mouse wheel scrolls in jumps; the parts glide after it.
    const glide = calm.matches || share < 0 ? 1 : 1 - Math.exp(-seconds * 9);
    const step = (to - share) * glide;
    hands.lies(story.axis(share, axle), share < ONE_PIECE);
    const turning = hands.step(seconds, calm.matches, !!track);
    if (turnable(share) === 0) hands.straighten();
    share = Math.abs(to - share) < 1e-4 ? to : share + step;
    const alive = works.step(seconds, settings, hands.open === 1 ? 0 : liveliness(share), calm.matches);
    let moving = swingRotor(seconds) || alive || turning || arriving > 0;
    const dark = settings.night ? 1 : 0;
    if (scene.night.value !== dark) {
      const way = calm.matches ? 1 : seconds / DUSK;
      scene.night.value = Math.min(1, Math.max(0, scene.night.value + (dark ? way : -way)));
      moving = true;
    }
    arriving = Math.max(0, arriving - seconds / ARRIVES);
    for (const side of ['top', 'corner', 'right', 'bottom'] as const) {
      const left = covers[side] - covered[side];
      if (!left) continue;
      covered[side] =
        calm.matches || Math.abs(left) < 0.5 ? covers[side] : covered[side] + left * (1 - Math.exp(-seconds * 8));
      moving = true;
    }
    if (over) {
      const part = press || hands.part ? null : partAt(over.x, over.y);
      if (!track) name(part, over.x, over.y);
      const moves = canTurn() || hands.zoom.by > 1;
      canvas.style.cursor =
        press?.dragged && moves ? 'grabbing' : part && (track || !canTurn()) ? 'pointer' : moves ? 'grab' : '';
      over = null;
    }
    if (!stale && !moving && Math.abs(step) < 1e-6) {
      // Between one still picture and the next the count goes on: whoever wants no motion never sees thirty in a row.
      if (scene.refine()) pace(seconds);
      return;
    }
    stale = false;
    draw();
    pace(seconds);
    const next = model.chapters.findLast((c) => share >= c.from) ?? null;
    if (next !== chapter) onChapter((chapter = next));
    if (stageAt(share) !== stage) onStage((stage = stageAt(share)));
    // A part that belongs to the dial side is held with that side in front.
    const shows = (story.side(share, hands) === 1) === (hands.part?.face === -1);
    if (shows !== dial) onSide((dial = shows));
    if (hands.zoom.by > 1.15 !== zoomed) onZoom((zoomed = !zoomed));
    if (step) {
      name(null);
      onShare(wanted);
    }
  };

  const resize = () => {
    scene.resize(canvas.clientWidth, canvas.clientHeight);
    // Drawn at once: a new size empties the canvas.
    if (share >= 0) draw();
  };
  resize();
  // A shader that does not work shows here, while the page can still do without.
  share = target();
  if (!from) works.hangRotor(story.falls(share, hands, down));
  draw();
  share = -1;
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const seen = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting === visible) return;
    visible = entry.isIntersecting;
    cancelAnimationFrame(frame);
    before = performance.now();
    if (visible) frame = requestAnimationFrame(tick);
  });
  seen.observe(track ?? canvas);

  const placeOf = (e: MouseEvent) => {
    const box = canvas.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const move = (e: PointerEvent) => {
    const { x, y } = placeOf(e);
    if (fingers.has(e.pointerId)) {
      const [a, b] = fingers.values();
      const before = b && {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        apart: Math.hypot(a.x - b.x, a.y - b.y),
        angle: Math.atan2(b.y - a.y, b.x - a.x),
      };
      Object.assign(fingers.get(e.pointerId)!, { x, y });
      if (before) {
        const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
        const spread = Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, before.apart);
        const angle = Math.atan2(b.y - a.y, b.x - a.x) - before.angle;
        if (pairMoves(Math.atan2(Math.sin(angle), Math.cos(angle)), spread)) return;
        shift(mx - before.x, my - before.y);
        enlarge(spread, mx, my, true);
        return;
      }
    }
    if (e.pointerType === 'mouse') {
      over = { x, y };
    }
    if (press?.id !== e.pointerId) return;
    const swipes = e.pointerType === 'touch';
    if (!press.dragged) {
      if (Math.hypot(x - press.x, y - press.y) < STILL) return;
      // Up or down, the finger scrolls the page.
      press.sideways = Math.abs(x - press.x) > Math.abs(y - press.y);
      if (swipes && !press.sideways) return;
      press.dragged = true;
      canvas.setPointerCapture(e.pointerId);
      if (canTurn()) hands.grab();
    }
    const [dx, dy] = [x - press.x, y - press.y];
    if (hands.part) turn(dx * perPixel(), dy * perPixel());
    else if (canTurn()) turn(press.sideways ? dx * perPixel() : 0, press.sideways ? 0 : dy * perPixel());
    else if (hands.zoom.by > 1) shift(dx, dy);
    Object.assign(press, { x, y });
  };
  const pick = (part: Part) => {
    // A canvas only keeps its picture until the browser has shown it.
    draw();
    const picture = document.createElement('canvas');
    picture.width = canvas.width;
    picture.height = canvas.height;
    picture.getContext('2d')?.drawImage(canvas, 0, 0);
    onPick({ part, model, hands, works, share, picture, box: canvas.getBoundingClientRect() });
  };
  const release = (e: PointerEvent) => {
    if (fingers.size === 2 && fingers.has(e.pointerId)) pairUp();
    fingers.delete(e.pointerId);
    if (press?.id !== e.pointerId) return;
    const { dragged } = press;
    press = null;
    if (dragged || e.type !== 'pointerup') return;
    const { x, y } = placeOf(e);
    const part = partAt(x, y);
    // A press beside the part puts it back.
    if (!track) return view(part);
    if (part) pick(part);
  };
  // One finger up or down has to go on scrolling the page.
  canvas.style.touchAction = 'pan-y pinch-zoom';
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      scene.relight();
      stale = true;
    },
    { signal },
  );
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'touch' && !track) fingers.set(e.pointerId, placeOf(e));
      if (fingers.size > 1) {
        // Two fingers zoom or twist; neither turns or presses.
        pairDown();
        press = null;
        return;
      }
      if (press || e.button) return;
      press = { id: e.pointerId, ...placeOf(e), dragged: false, sideways: false };
    },
    { signal },
  );
  canvas.addEventListener('pointermove', move, { signal });
  canvas.addEventListener('pointerup', release, { signal });
  canvas.addEventListener('pointercancel', release, { signal });
  canvas.addEventListener(
    'pointerleave',
    () => {
      over = null;
      name(null);
      if (!press?.dragged) press = null;
    },
    { signal },
  );
  /** Two fingers on a trackpad arrive as a wheel, and as one with Ctrl when they spread. */
  const wheel = (e: WheelEvent) => {
    const unit = e.deltaMode ? LINE : 1;
    const [x, y] = [e.deltaX * unit, e.deltaY * unit];
    const sideways = Math.abs(x) > Math.abs(y);
    // Twisting fingers slide a little as well.
    if (pair.means === 'twist') return e.preventDefault();
    if (track) {
      // Up and down scrolls the page, which takes the movement apart.
      if (e.ctrlKey || !sideways || !canTurn() || !e.cancelable) return;
    } else if (e.ctrlKey) {
      e.preventDefault();
      const at = placeOf(e);
      enlarge(Math.exp(-Math.max(-40, Math.min(40, y)) * 0.01), at.x, at.y, true);
      return;
    } else if (!sideways && e.cancelable && (scrollY > 1 || (wanted >= 1 && y > 0))) {
      // Laid out, or already on the way to the footer: up and down scroll the page.
      return;
    }
    e.preventDefault();
    // Not every browser tells of a twist, so a swipe spins it too: a part any way, the movement sideways.
    if (hands.part || (sideways && canSpin())) return spinBy((sideways ? x : y) * perPixel() * SWIPE);
    // Two fingers move the picture, except up and down where that takes the movement apart.
    if (sideways || (!canTurn() && hands.zoom.by > 1)) return shift(-x, -y);
    trip = null;
    wanted = Math.min(1, Math.max(0, wanted + y / SCROLLS));
  };
  canvas.addEventListener('wheel', wheel, { signal, passive: false });
  // Safari alone tells how far two fingers on a trackpad have twisted. On a touchscreen they are pointers already.
  let last = { rotation: 0, scale: 1 };
  const gesture = (event: Event) => {
    const e = event as MouseEvent & typeof last;
    if (fingers.size) return;
    if (!track) e.preventDefault();
    if (e.type === 'gestureend') return pairUp();
    if (e.type === 'gesturestart') {
      pairDown();
      last = { rotation: e.rotation, scale: e.scale };
      return;
    }
    const spread = e.scale / last.scale;
    const twists = pairMoves(((e.rotation - last.rotation) * Math.PI) / 180, spread);
    last = { rotation: e.rotation, scale: e.scale };
    if (twists) return e.preventDefault();
    const at = placeOf(e);
    if (!track) enlarge(spread, at.x, at.y, true);
  };
  for (const type of ['gesturestart', 'gesturechange', 'gestureend'])
    canvas.addEventListener(type, gesture, { signal, passive: false });
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    seen.disconnect();
  });
  onStage((stage = stageAt(wanted)));
  onReady({
    parts: model.parts,
    groups: model.groups,
    view,
    turn(x, y) {
      if (canTurn()) turn(x, y);
    },
    set(next) {
      settings = next;
    },
    face(dial) {
      if (canTurn()) hands.face(dial);
    },
    zoom(by) {
      // Around the middle of what is free.
      const { top, right, bottom } = covers;
      enlarge(by, (canvas.clientWidth - right) / 2, (canvas.clientHeight + top - bottom) / 2, false);
    },
    cover(sides) {
      covers = sides;
    },
    reset() {
      hands.unzoom();
      hands.face(hands.part?.face === -1);
    },
    share: () => share,
    go(next) {
      view(null);
      hands.unzoom();
      trip = null;
      if (typeof next === 'number') {
        wanted = next;
        return;
      }
      const to = STAGES[next];
      trip = { from: wanted, to, done: 0, takes: Math.max(0.6, Math.abs(to - wanted) * TRAVELS) };
    },
  });
  if (from) view(from.part);
}
