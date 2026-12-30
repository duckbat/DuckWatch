import { Quaternion, Vector3 } from 'three';
import type { Carrier } from '../movement/movement-model';
import type { Works } from '../movement/movement-works';
import { anglesAt, type Motion } from './exhibit-motion';

const RAD = Math.PI / 180;
const X = new Vector3(1, 0, 0);
const Z = new Vector3(0, 0, 1);
/** Turns a part whose own axis is z so that it lies along -x. */
const LYING = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2);

/** A tourbillon or a balance as it runs. Cages carry each other: what is on the inner one turns with all of them. */
export function createExhibitWorks(motion: Motion): Works {
  let beats = motion.still;
  let at = anglesAt(motion, beats);
  let swing = 0;
  /** Whole turns the second axis had behind it when it was last in one piece, in degrees. */
  let behind = 0;
  const own = new Quaternion();
  const gallery = new Quaternion();
  const cage3 = new Quaternion();
  const cage2 = new Quaternion();
  const cage1 = new Quaternion();
  const balance = new Quaternion();
  const base = new Quaternion();
  const carriers: Record<Carrier, Quaternion> = {
    base,
    gallery,
    cage3,
    cage2,
    cage1,
    escape: cage1,
    fork: cage1,
    balance,
  };
  const about = (axis: Vector3, degrees: number) => own.setFromAxisAngle(axis, degrees * RAD);

  return {
    flow: 0,
    travelled: 0,
    swingRotor: () => false,
    stopRotor() {},
    hangRotor() {},
    rollRotor() {},
    step(seconds, { playing, speed }, life) {
      if (!playing || !life) return false;
      beats += seconds * speed * motion.beats * life;
      return true;
    },
    swing: () => Math.sin(beats * Math.PI),
    arrange(swings, lined) {
      at = anglesAt(motion, beats);
      swing = swings * motion.swing;
      // To come apart along one line, the cage that tips over comes upright first.
      if (lined === 0 || lined === 1) behind = 360 * Math.round(at.cage2 / 360);
      gallery.copy(about(Z, at.gallery));
      cage3.copy(about(Z, at.cage3));
      cage2.copy(cage3).multiply(about(X, (at.cage2 - behind) * (1 - lined)));
      cage1.copy(cage2).multiply(about(Z, at.cage1));
      balance.copy(cage1).multiply(about(Z, swing));
    },
    place(part, place, turn) {
      const carrier = carriers[part.on ?? 'base'];
      place.set(...part.at).applyQuaternion(carrier);
      turn.copy(carrier);
      // These two turn about an axis of their own.
      if (part.on === 'escape' || part.on === 'fork') turn.multiply(about(Z, at[part.on] * (part.turns ?? 1)));
      if (part.axis) turn.multiply(LYING);
    },
    winds: (part) => (part.helix || part.coil ? swing * RAD : 0),
  };
}
