import { Quaternion, Vector3 } from 'three';
import type { Model, Part } from './movement-model';
import { createRotor, type Pull } from './movement-rotor';
import { anglesAt, MOTIONS } from '../museum/exhibit-motion';

/** What the visitor has set. speed: 1 is as quick as the real one. */
export type Settings = { playing: boolean; speed: number; flow: boolean; wrist: boolean; night: boolean };

/** What moves the parts of whatever is shown. */
export type Works = {
  /** How far the energy has come into view, 0 to 1, and how far it has travelled. */
  readonly flow: number;
  readonly travelled: number;
  /**
   * The rotor moves on by itself. pull: gravity in the plane of the movement, spun: how much quicker the movement turns
   * about its axis than before. Returns whether it moved.
   */
  swingRotor: (seconds: number, settings: Settings, pull: Pull, spun: number, calm: boolean) => boolean;
  stopRotor: () => void;
  hangRotor: (pull: Pull) => void;
  rollRotor: () => void;
  /** life: 1 while it is together or in a row, 0 once it lies on the page. Returns whether anything moved. */
  step: (seconds: number, settings: Settings, life: number, calm: boolean) => boolean;
  /** How far the balance is out, -1 to 1. */
  swing: () => number;
  /** Before parts are placed: how far the balance is shown out, and how far all axes have come into one line, 0 to 1. */
  arrange: (swing: number, lined: number) => void;
  /** Where a part sits now, in millimetres, and how it is turned. */
  place: (part: Part, place: Vector3, turn: Quaternion) => void;
  /** How far the balance has wound a hairspring, in radians. */
  winds: (part: Part) => number;
};

const AXIS = new Vector3(0, 0, 1);
const RAD = Math.PI / 180;
/** Beats of the real movement in a second, with a pallet fork. */
const BEATS = 8;
/** Degrees a second a wheel turns at most: quicker, a screen shows teeth running backwards. */
const FASTEST = 360;
/** Seconds the energy needs to show. */
const SHOWS = 0.6;
/** How quickly the hands and the date go to where they belong, per second. */
const SETS = 2.5;
const DATES = 12;
const DAY = 86400;
/** Seconds the date needs to jump. */
const JUMPS = 240;
/** Beats after which every kind of escapement stands as it did before. */
const ROUND = 120;
/** Beats in which the balance tips the fork over, in the middle of its swing. */
const TIPS = 0.1;
const MONTH = 31;

const toward = (from: number, to: number, by: number) => from + Math.max(-by, Math.min(by, to - from));
/** The escapement lets its wheel go a little further each time the balance passes its middle. */
const ticksAt = (beats: number) => Math.floor(beats) + smooth((beats % 1) / 0.16);
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
/** The shortest way round, in degrees. */
const wrap = (degrees: number) => degrees - 360 * Math.round(degrees / 360);

/** The movement as it runs: how far every wheel has turned by now. The hands show the time of day. */
export function createWorks({ parts, shown, escapement }: Pick<Model, 'parts' | 'shown' | 'escapement'>): Works {
  const motion = escapement && MOTIONS[escapement];
  const perSecond = motion?.beats ?? BEATS;
  const midnightOf = (day: Date) => new Date(day).setHours(0, 0, 0, 0);
  const loaded = new Date();
  /** Days from the date the model was built at to the one it shows, at the start. */
  let dates = loaded.getDate() - shown.date;
  /** Seconds from the time the model was built at to now, and to the time it shows. */
  const now = () => {
    const t = new Date();
    // Read off the clock, as a day on which the clocks change has 23 or 25 hours.
    const days = Math.round((midnightOf(t) - midnightOf(loaded)) / (DAY * 1000));
    const seconds = t.getHours() * 3600 + t.getMinutes() * 60 + t.getSeconds() + t.getMilliseconds() / 1000;
    return days * DAY + seconds - shown.time;
  };
  let time = now();
  let beats = (((time * perSecond) % ROUND) + ROUND) % ROUND;
  const escapes = (part: Part) => part.name === 'escape-wheel';
  const turned = new Map(
    parts.filter((p) => p.step).map((p) => [p.name, p.step! * (escapes(p) ? ticksAt(beats) : time * perSecond)]),
  );
  /** Days the date disc has to jump. */
  const dateAt = () => {
    const days = (shown.time + time) / DAY;
    return dates + Math.floor(days) - 1 + smooth(((days - Math.floor(days)) * DAY) / JUMPS);
  };
  let date = dateAt();
  /** Seconds the chronograph has run. */
  let timed = 0;
  const rotor = createRotor(parts.find((p) => p.heavy !== undefined)?.heavy ?? 0);
  let flow = 0;
  let travelled = 0;
  let walked = 0;
  let wound = 0;
  let out = 0;
  /** Degrees a part has turned about its own axis. */
  const angle = (part: Part) => {
    if (motion && (part.on === 'escape' || part.on === 'fork'))
      return anglesAt(motion, beats)[part.on] * (part.turns ?? 1);
    const tips = Math.floor(beats + TIPS / 2) + smooth(((beats + TIPS / 2) % 1) / TIPS);
    return (
      (part.swing ?? 0) * out +
      (part.fork ?? 0) * (Math.abs((tips % 2) - 1) * 2 - 1) +
      (turned.get(part.name) ?? 0) +
      (((part.chrono ?? 0) * timed) % 360) +
      (part.rotor ?? 0) * rotor.angle +
      (part.wound ?? 0) * wound +
      (part.jump ?? 0) * date
    );
  };

  return {
    get flow() {
      return flow;
    },
    get travelled() {
      return travelled;
    },
    swingRotor(seconds, { playing, wrist }, pull, spun, calm) {
      const before = rotor.angle;
      const walks = wrist && playing;
      if (walks) {
        // An arm that swings as someone walks, now and then with a turn of the wrist.
        walked += seconds;
        pull = {
          x: pull.x + 0.55 * Math.sin(5.6 * walked) + 0.35 * Math.sin(1.3 * walked),
          y: pull.y + 0.4 * Math.sin(2.1 * walked),
        };
      }
      let moves = false;
      if (calm && !walks) rotor.hang(pull);
      else moves = rotor.step(seconds, pull, spun);
      wound += Math.abs(rotor.angle - before);
      return moves || rotor.angle !== before;
    },
    stopRotor: rotor.stop,
    hangRotor: rotor.hang,
    rollRotor: rotor.roll,
    step(seconds, { playing, speed, flow: flows }, life, calm) {
      const shows = toward(flow, flows ? 1 : 0, calm ? 1 : seconds / SHOWS);
      const moved = shows !== flow;
      flow = shows;
      if (!playing || !life) return moved;
      if (flow) travelled += seconds;
      const before = ticksAt(beats);
      // Quicker than the real one, the escapement stays at its own speed and the wheels run ahead of it.
      beats += seconds * Math.min(speed, 1) * perSecond * life;
      const ticks = ticksAt(beats) - before;
      time += seconds * speed * life;
      timed += seconds * speed * life;
      // At its real speed the movement also keeps the real time.
      const sets = speed === 1 && life === 1 ? 1 - Math.exp(-seconds * SETS) : 0;
      if (sets) {
        time = now();
        // The disc always has 31 days: after a shorter month someone has to set it on, as with the real watch.
        const day = dates + Math.floor((shown.time + time) / DAY);
        dates += (((new Date().getDate() - shown.date - day) % MONTH) + MONTH) % MONTH;
      }
      date += (dateAt() - date) * (1 - Math.exp(-seconds * DATES));
      for (const part of parts) {
        if (!part.step) continue;
        const at = turned.get(part.name)!;
        if (escapes(part)) {
          turned.set(part.name, at + part.step * ticks);
          continue;
        }
        // The balance beats, but the wheels and the hands glide: a beat is too small to be seen as one.
        const by = part.step * perSecond * speed * seconds * life;
        const most = FASTEST * seconds;
        const next = at + Math.max(-most, Math.min(most, by));
        turned.set(part.name, next + wrap(part.step * perSecond * time - next) * sets);
      }
      return true;
    },
    swing: () => Math.sin(beats * Math.PI),
    arrange(swing) {
      out = swing;
    },
    place(part, place, turn) {
      place.set(...part.at);
      turn.setFromAxisAngle(AXIS, angle(part) * RAD);
    },
    winds: (part) => (part.wind ?? 0) * RAD * out,
  };
}
