/** Share of a beat in which the cages jump on. */
const JUMP = 0.2;

/**
 * Degrees everything goes on by with a beat. All of it hangs on the escape wheel, which lets half a tooth pass each time;
 * the rest follows from the teeth that roll on each other.
 */
type Train = { cage1: number; cage2: number; cage3: number; gallery: number; escape: number };
/** How a tourbillon, or a balance with its hairspring, moves. */
export type Motion = {
  /** Half swings of the balance in a second. */
  beats: number;
  /** Without one there is no cage to turn. */
  train?: Train;
  /** Degrees the balance swings to each side, and the fork leans. */
  swing: number;
  leans: number;
  /** Millimetres from the balance staff to the pin that throws the fork over, and to the axis of the fork. */
  pin: number;
  fork: number;
  /** How far the wheels have pushed the fork, as shares of a beat, by degrees of its lean. Without it they jump on. */
  push?: readonly (readonly [lean: number, share: number])[];
  /** The beat it starts at, and stays at when it may not move. */
  still: number;
};

/** 24 teeth that stand still on cage 2, and cage 1 walks round them: once in 8 seconds. */
const blue = 360 / 24 / 2;
/** A wheel of 20 teeth on cage 1, whose pinion of 9 walks round a wheel of 81: cage 1 turns once in 60 seconds. */
const silver = 360 / 20 / 2 / (81 / 9);
/** 15 teeth, and a pinion of 12 that walks round a wheel of 120 under the cage: clockwise in 60 seconds, like a hand. */
const gold = -360 / 15 / 2 / (120 / 12);
export const MOTIONS = {
  blue: {
    beats: 6,
    // The bell of cage 1 (40 teeth) rolls on an upright ring (60), the wheel of cage 2 (30) on the gallery (100), which
    // turns itself, half as fast as cage 3.
    train: {
      cage1: blue,
      cage2: -blue / 1.5,
      cage3: 2 * ((-blue / 1.5) * 0.3),
      gallery: (-blue / 1.5) * 0.3,
      escape: 0,
    },
    swing: 250,
    leans: 8,
    pin: 0.72,
    fork: 2.05,
    still: 215.4,
  },
  silver: {
    beats: 6,
    // The bell of cage 1 (96 teeth) rolls on a drum of cage 3 (24), the wheel of cage 2 (36) on the gallery (120), which
    // stands still: 15 and 50 seconds.
    train: { cage1: silver, cage2: silver * 4, cage3: (-silver * 4 * 36) / 120, gallery: 0, escape: silver * 9 },
    swing: 250,
    leans: 8,
    pin: 0.42,
    fork: 1.55,
    still: 8.4,
  },
  gold: {
    beats: 5,
    // One axis only.
    train: { cage1: gold, cage2: 0, cage3: 0, gallery: 0, escape: gold * 10 },
    swing: 250,
    leans: 8,
    pin: 0.55,
    fork: 2.55,
    still: 28.4,
  },
  // These two have no cage: the escape wheels turn by half a tooth with every beat.
  twin: {
    beats: 10,
    // Two wheels of 6 double hooks: this one goes anticlockwise, and takes the other along the other way.
    train: { cage1: 0, cage2: 0, cage3: 0, gallery: 0, escape: 360 / 6 / 2 },
    swing: 250,
    leans: 26.4,
    pin: 1.84,
    fork: 3.35,
    // Found by letting a wheel follow the fork as closely as their shapes allow.
    push: [
      [-23, 0],
      [-21.5, 0.013],
      [-19.8, 0.037],
      [-16.5, 0.093],
      [-9.9, 0.213],
      [0, 0.4],
      [9.9, 0.593],
      [16.5, 0.74],
      [19.8, 0.833],
      [21.4, 0.917],
      [23.1, 1],
    ],
    still: 8.4,
  },
  coaxial: {
    beats: 7,
    // 8 teeth, clockwise.
    train: { cage1: 0, cage2: 0, cage3: 0, gallery: 0, escape: -360 / 8 / 2 },
    swing: 250,
    leans: 8,
    pin: 0.6,
    fork: 3.24,
    still: 8.4,
  },
} satisfies Record<string, Motion>;

const RAD = Math.PI / 180;
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
const STILL: Train = { cage1: 0, cage2: 0, cage3: 0, gallery: 0, escape: 0 };

/** The share that belongs to `lean`, on straight lines between the pairs. */
function shareAt(push: NonNullable<Motion['push']>, lean: number) {
  const next = push.findIndex(([at]) => at >= lean);
  if (next < 0) return 1;
  if (next === 0) return 0;
  const [[a, from], [b, to]] = [push[next - 1], push[next]];
  return from + ((to - from) * (lean - a)) / (b - a);
}

/** Degrees of everything that turns, `beats` after the balance last went through its middle at rest. */
export function anglesAt({ train = STILL, swing, leans, pin: far, fork, push }: Motion, beats: number) {
  const balance = swing * Math.sin(beats * Math.PI);
  // Around the middle of its swing the pin takes the fork along; then the fork rests on that side.
  const pin = Math.max(-90, Math.min(90, balance)) * RAD;
  const free = -Math.atan2(far * Math.sin(pin), fork - far * Math.cos(pin)) / RAD;
  const lean = Math.max(-leans, Math.min(leans, free));
  // With every beat the fork goes over to the other side, back and forth.
  const beat = Math.round(beats);
  const steps = push ? beat + shareAt(push, beat % 2 ? lean : -lean) : Math.floor(beats) + smooth((beats % 1) / JUMP);
  return {
    cage1: train.cage1 * steps,
    cage2: train.cage2 * steps,
    cage3: train.cage3 * steps,
    gallery: train.gallery * steps,
    escape: train.escape * steps,
    balance,
    fork: lean,
  };
}
