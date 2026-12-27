import { Quaternion, Vector3 } from 'three';
import type { Part } from './movement-model';

/**
 * How something is held, in radians: turned about its own upright line, then tipped over the line across the screen. Its
 * upright line stays upright on the screen that way, however it is dragged about.
 */
type Pose = { yaw: number; tip: number };
/**
 * A part taken out to be looked at. near: 0 where it belongs, 1 right in front of the visitor.
 * spun: radians about its own axis.
 */
export type View = { part: Part; near: number; pose: Pose; turned: Quaternion; spun: number };

/** Seconds a part needs to come close. */
const COMES = 0.6;
/** How quickly it turns to a side or a zoom settles, per second. */
const SETTLES = 6;
/** How quickly it catches up with fingers that spin it, per second. */
const CATCHES = 9;
/** How quickly it runs out once they let go, per second, and the fastest it spins, in radians a second. */
const RUNS_OUT = 0.9;
const FASTEST = 14;
const LARGEST = 5;
/** A part made this much smaller goes back to its place. */
const PUT_BACK = 0.8;
const FRONT: Pose = { yaw: 0, tip: 0 };
// Tipped over the line to the crown, so that 12 comes to the top.
const OVER: Pose = { yaw: 0, tip: Math.PI };
// A part that lies with 12 up already, like the dial, has it there on its back too.
const AROUND: Pose = { yaw: Math.PI, tip: 0 };
/** A part on its edge still turns this much with a drag sideways, and comes upright this quickly, or it would seem stuck. */
const LEAST = 0.4;
const RIGHTS = 1.2;
/** The movement is held at a slant and its dial sits in it at one: seen from the back they cancel out, from the dial they add up. */
const SLANT = Math.PI / 15;
const ACROSS = new Vector3(1, 0, 0);
const UPRIGHT = new Vector3(0, 1, 0);
const AXLE = new Vector3(0, 0, 1);

/** The same angle between half a turn back and half a turn on. */
export const nearest = (angle: number) => angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));
const toward = (from: number, to: number, by: number) =>
  from < to ? Math.min(to, from + by) : Math.max(to, from - by);

/** What the visitor's hands do: flip the whole movement over, or take a part and turn that. */
export function createHands() {
  const whole = new Quaternion();
  const pose = { ...FRONT };
  const by = new Quaternion();
  /** How far the whole movement is spun about its own axis, and how far it still has to go, in radians. */
  let spun = 0;
  let toSpin = 0;
  /** How fast that goes, and how fast it still runs by itself, in radians a second. */
  let spinning = 0;
  let whirl = 0;
  let views: View[] = [];
  let part: Part | null = null;
  let open = 0;
  let facing: Pose | null = null;
  /** How much larger the picture is, and its middle in millimetres. */
  const zoom = { by: 1, x: 0, y: 0 };
  const wanted = { by: 1, x: 0, y: 0 };

  /** How much smaller a part has been made than it comes. */
  let squeezed = 1;

  const inFront = () => (part ? views.at(-1)! : { pose, turned: whole });
  const hold = (yaw: number, tip: number) => {
    const { pose: held, turned } = inFront();
    Object.assign(held, { yaw: nearest(yaw), tip: nearest(tip) });
    // Seen on its edge, what is turned sideways would lean, so there it comes back to the middle.
    const level = (Math.sin(2 * held.yaw) / 2) * Math.sin(held.tip) ** 2;
    turned.setFromAxisAngle(ACROSS, held.tip).multiply(by.setFromAxisAngle(UPRIGHT, held.yaw - level));
    if (part) return;
    const slant = (SLANT * (1 - Math.cos(held.tip))) / 2;
    turned.multiply(by.setFromAxisAngle(AXLE, slant));
  };
  const spunBy = () => (part ? views.at(-1)!.spun : spun);
  const spinTo = (angle: number) => {
    if (part) views.at(-1)!.spun = nearest(angle);
    else spun = nearest(angle);
  };

  return {
    whole,
    /** Spins what is in front about its own axis, like a fidget spinner. */
    spin(angle: number, calm: boolean) {
      whirl = 0;
      facing = null;
      if (calm) spinTo(spunBy() + angle);
      else toSpin += angle;
    },
    /** Lets it run on as fast as the fingers were spinning it. */
    fling() {
      whirl = Math.max(-FASTEST, Math.min(FASTEST, spinning));
    },
    /** Puts the whole movement back the way it is held by itself. */
    straighten() {
      whole.identity();
      Object.assign(pose, FRONT);
      spun = toSpin = whirl = 0;
    },
    zoom,
    /** About its own axis, in radians. */
    get spun() {
      return spun;
    },
    get views() {
      return views;
    },
    get part() {
      return part;
    },
    /** How far everything else has made room for the part, 0 to 1. */
    get open() {
      return open;
    },
    get squeezed() {
      return squeezed;
    },
    /** Whether zooming out this much more is meant to put the part back. */
    putsBack(by: number) {
      if (!part || by >= 1 || wanted.by > 1) return false;
      squeezed *= by;
      return squeezed < PUT_BACK;
    },
    take(next: Part | null) {
      if (next === part) return;
      part = next;
      toSpin = whirl = 0;
      facing = null;
      views = views.filter((v) => v.part !== next);
      if (next) squeezed = 1;
      if (next) views.push({ part: next, near: 0, pose: { ...FRONT }, turned: new Quaternion(), spun: 0 });
    },
    grab() {
      facing = null;
      toSpin = whirl = 0;
    },
    /** Turns what is in front to show its dial side or its back. */
    face(dial: boolean) {
      toSpin = whirl = 0;
      const lies = part?.face === -1;
      facing = dial === lies ? FRONT : lies ? AROUND : OVER;
    },
    /**
     * Makes the picture `by` times larger around the point x, y, in millimetres from the middle of the unzoomed picture.
     * width, height: of that picture. at once: while fingers or a wheel do it.
     */
    enlarge(by: number, x: number, y: number, width: number, height: number, atOnce: boolean) {
      const next = Math.min(LARGEST, Math.max(1, wanted.by * by));
      const edge = (1 - 1 / next) / 2;
      const within = (v: number, most: number) => Math.min(most, Math.max(-most, v));
      wanted.x = within(wanted.x + x / wanted.by - x / next, width * edge);
      wanted.y = within(wanted.y + y / wanted.by - y / next, height * edge);
      wanted.by = next;
      if (atOnce) Object.assign(zoom, wanted);
    },
    /** x, y: millimetres of the unzoomed picture. */
    shift(x: number, y: number, width: number, height: number) {
      wanted.x -= x / wanted.by;
      wanted.y -= y / wanted.by;
      this.enlarge(1, 0, 0, width, height, true);
    },
    unzoom() {
      Object.assign(wanted, { by: 1, x: 0, y: 0 });
    },
    /** Tips the whole movement over the line to its crown, by radians. No other way ends on the dial with 12 on top. */
    flip(angle: number) {
      hold(0, pose.tip + angle);
    },
    /** Turns the part in front, by radians to the right and down. */
    turn(x: number, y: number) {
      const { yaw, tip } = inFront().pose;
      // Upside down, its upright line points the other way.
      const way = Math.cos(tip) < 0 ? -1 : 1;
      const upright = nearest((way < 0 ? Math.PI : 0) - tip);
      const sideways = Math.max(0, Math.abs(x) - Math.abs(y));
      const rights = 1 - Math.exp(-sideways * RIGHTS * Math.sin(tip) ** 2);
      hold(yaw + x * way * Math.max(LEAST, Math.abs(Math.cos(tip))), tip + y + upright * rights);
    },
    /**
     * Moves on by this much time. calm: without the way in between. spins: whether the whole movement may be spun.
     * Returns whether anything moved.
     */
    step(seconds: number, calm: boolean, spins: boolean) {
      let moved = false;
      if (toSpin || whirl) {
        const now = Math.abs(toSpin) < 0.001 ? toSpin : toSpin * (1 - Math.exp(-seconds * CATCHES));
        toSpin -= now;
        spinTo(spunBy() + now + whirl * seconds);
        if (seconds) spinning = now / seconds;
        whirl = Math.abs(whirl) < 0.05 ? 0 : whirl * Math.exp(-seconds * RUNS_OUT);
        moved = true;
      } else spinning = 0;
      const settled = calm ? 1 : 1 - Math.exp(-seconds * SETTLES);
      if (facing) {
        const { yaw, tip } = inFront().pose;
        const left = [nearest(facing.yaw - yaw), nearest(facing.tip - tip), spunBy()];
        const there = left.every((angle) => Math.abs(angle) < 0.002);
        const share = there ? 1 : settled;
        hold(yaw + left[0] * share, tip + left[1] * share);
        spinTo(left[2] * (1 - share));
        moved = true;
        if (there) facing = null;
      }
      // It was spun on the page it came from.
      if (spun && !spins) {
        spun = Math.abs(spun) < 0.002 ? 0 : spun * (1 - settled);
        moved = true;
      }
      if (part && squeezed < 1) {
        squeezed = squeezed > 0.998 ? 1 : squeezed + (1 - squeezed) * (1 - Math.exp(-seconds * 3));
        moved = true;
      }
      for (const key of ['by', 'x', 'y'] as const) {
        const left = wanted[key] - zoom[key];
        if (!left) continue;
        zoom[key] = Math.abs(left) < 0.002 ? wanted[key] : zoom[key] + left * settled;
        moved = true;
      }
      const way = calm ? 1 : seconds / COMES;
      const opened = part ? 1 : 0;
      if (open !== opened) moved = true;
      open = toward(open, opened, way);
      for (const v of views) {
        const to = v.part === part ? 1 : 0;
        if (v.near !== to) moved = true;
        v.near = toward(v.near, to, way);
      }
      views = views.filter((v) => v.near > 0 || v.part === part);
      return moved;
    },
  };
}
export type Hands = ReturnType<typeof createHands>;
