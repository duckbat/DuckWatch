/** Which way things fall, in the plane of the movement: 1 is all of gravity, 0 none, as when it lies flat. */
export type Pull = { x: number; y: number };

/** Radians a second, a second, that gravity gives it at most. Larger than life, it swings slower than the real one. */
const GRAVITY = 46;
/** What the ball bearing and the winding take from its speed, per second, and the pull it needs to start moving. */
const DRAG = 0.9;
const GRIP = 1.6;
/** Radians a second it turns at most. */
const FASTEST = 22;
const STEP = 1 / 240;
const rad = Math.PI / 180;

/** The weight that winds the movement: heavy on one side, so it falls to the lowest point and swings there. */
export function createRotor(heavy: number) {
  let angle = 0;
  let speed = 0;

  return {
    /** Degrees from where it stood at first. */
    get angle() {
      return angle / rad;
    },
    /** case: radians a second the movement around it speeds up by; the weight stays behind. Returns whether it moves. */
    step(seconds: number, pull: Pull, spun: number) {
      speed -= spun;
      // The whole of every frame in even steps, or it would judder.
      const steps = Math.max(1, Math.ceil(seconds / STEP - 0.05));
      const each = seconds / steps;
      for (let i = 0; i < steps; i++) {
        const at = heavy * rad + angle;
        const push = GRAVITY * (pull.y * Math.cos(at) - pull.x * Math.sin(at));
        // Nothing holds the weight up at the highest point: balanced there, it tips over.
        const high = GRAVITY * (pull.x * Math.cos(at) + pull.y * Math.sin(at)) < -GRIP;
        const grip = high ? 0 : GRIP;
        const falls = high && Math.abs(push) < GRIP ? (push < 0 ? -GRIP : GRIP) : push;
        if (!speed && Math.abs(falls) <= grip) continue;
        const next = speed + (falls - DRAG * speed) * each;
        // The grip slows it, and holds it once it would turn round.
        const slowed = Math.sign(next) * Math.max(0, Math.abs(next) - grip * each);
        speed = Math.max(-FASTEST, Math.min(FASTEST, slowed));
        angle += speed * each;
      }
      return speed !== 0;
    },
    /** The movement around it has turned half round, but not the weight. */
    roll() {
      angle -= Math.PI;
    },
    /** Stops it where it is. */
    stop() {
      speed = 0;
    },
    /** Hangs at the lowest point at once, the short way round. */
    hang(pull: Pull) {
      speed = 0;
      if (GRAVITY * Math.hypot(pull.x, pull.y) <= GRIP) return;
      const off = Math.atan2(pull.y, pull.x) - heavy * rad - angle;
      const short = Math.atan2(Math.sin(off), Math.cos(off));
      // Rounding alone would keep it moving, and the picture being drawn.
      if (Math.abs(short) > 1e-6) angle += short;
    },
  };
}
