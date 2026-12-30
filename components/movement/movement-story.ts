import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import type { Hands } from './movement-hands';
import type { Model } from './movement-model';
import { DISTANCE, type MovementScene } from './movement-scene';
import type { Works } from './movement-works';

const { clamp, lerp, smoothstep, degToRad: rad } = MathUtils;

/** Pixels at the edges of the picture that something else lies on. */
export type Covered = {
  top: number;
  /** The same while the movement is whole: round, it can leave the corners free. */
  corner: number;
  right: number;
  bottom: number;
};
type Stretch = readonly [from: number, to: number];
/** The scroll goes from 0 (whole) to 1 (every part on the page). The movement stops before its parts lie down. */
const STOPS: Stretch = [0.5, 0.57];
const APART: Stretch = [0.03, 0.55];
/** Until then the cages that turn about several axes have come into one line. */
const LINES_UP: Stretch = [0, 0.16];
export const LAID: Stretch = [0.58, 0.97];
/** How much of such a stretch a single part needs for its own way. */
const LIFTS = 0.22;
const FLIES = 0.45;
/** It comes closer as it does. */
const GROWS: Stretch = [0.12, 0.5];
/** How far the winding crown stands out of the movement, and half its width, in millimetres. */
const STEM = 3.6;
const RIM = 3.1;
/** Room kept beside it, so that taken apart it can be drawn out a good part of its way. */
const DRAWN = 9;
/** The movement can be turned by hand until its parts lie down. */
const TURNS: Stretch = [0.56, 0.68];
/** The way of the power shows as long as the wheels stand in a row. */
const POWERS: Stretch = [0.52, 0.6];
/** How much is seen of the parts in front of the power. */
const GLASS = 0.14;
/** How far in front of the page a part taken out is held, in millimetres, and how it is held first. */
const HELD = 30;
const HOLD = new Quaternion().setFromEuler(new Euler(rad(-24), rad(-26), 0));
/** Share of the picture's height under the parts, for the text, and the least it needs in pixels. */
const TEXT = 0.14;
const TEXT_PIXELS = 126;
/** Seconds the power needs from the barrel to the balance. */
const ROUND = 14;
/** Size of its dots, in millimetres of the movement. */
const DOT = 0.84;
/** It shrinks this far to stay clear of other things; after that it goes behind them. */
const SMALLEST = 0.4;
/** How high above the page the movement floats, in millimetres. */
const RAISED = 16;

const AXIS = new Vector3(0, 0, 1);
const ACROSS = new Vector3(1, 0, 0);
const CROWN = new Vector3(1, 0, 0);
const OVER = new Quaternion(0, 1, 0, 0);

const ease = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
/** 0 to 1: how far the part whose turn is `order` (0 first, 1 last) is on its way. */
function progress(order: number, scroll: number, [from, to]: Stretch, share: number) {
  const x = (scroll - from) / (to - from);
  return ease(clamp((x - order * (1 - share)) / share, 0, 1));
}

/** How much of the visitor's own turn the whole movement keeps, from 1 to 0. */
export const turnable = (scroll: number) => 1 - smoothstep(scroll, ...TURNS);
/** How freely the movement runs, from 1 to 0. */
export const liveliness = (scroll: number) => 1 - smoothstep(scroll, ...STOPS);

/**
 * Puts every part where it belongs at any point of the scroll.
 * seen: how it is first held, in radians: from how high up over its edge, and how far it is turned about its axis.
 */
export function createStory(scene: MovementScene, model: Model, seen?: { high: number; turned: number }) {
  const wholeTurn = new Quaternion();
  const place = new Vector3();
  const turn = new Quaternion();
  const laidPlace = new Vector3();
  const laidTurn = new Quaternion();
  const spin = new Quaternion();
  const euler = new Euler();
  const own = new Quaternion();
  const middleOf = new Vector3();
  const sideways = new Vector3();
  const powered = new Set(['hairspring', ...model.flow.map((f) => f.part)]);
  // The way of the power, point after point, and how many millimetres along each point is.
  const way = model.flow.flatMap(({ part, points }) => points.map((p) => ({ part, at: new Vector3(...p), far: 0 })));
  const sitsAt = (part: string) => new Vector3(...model.parts.find((p) => p.name === part)!.at);
  let length = 0;
  way.forEach((point, i) => {
    if (i) {
      const from = way[i - 1];
      length += from.at
        .clone()
        .add(sitsAt(from.part))
        .distanceTo(point.at.clone().add(sitsAt(point.part)));
    }
    point.far = length;
  });
  const ends = [new Vector3(), new Vector3()];
  /** How far the stem is pulled out; what sits on it goes a part of that way. */
  const pulled = Math.max(...model.parts.map((p) => Math.hypot(...(p.slide ?? [0, 0]))));
  /** The room every part needs in the movement, whichever way it has turned there: its lowest and highest point, and how wide. */
  const rooms = model.parts.map((part) => {
    const { shape, pivot, at } = part;
    const { position } = model.geometries.get(shape)!.attributes;
    let [low, high, radius] = [Infinity, -Infinity, 0];
    for (let i = 0; i < position.count; i++) {
      place.fromBufferAttribute(position, i).sub(middleOf.set(...pivot));
      if (part.axis) place.set(-place.z, place.y, place.x);
      const z = place.z + at[2];
      low = Math.min(low, z);
      high = Math.max(high, z);
      radius = Math.max(radius, Math.hypot(place.x, place.y));
    }
    return { part, low, high, radius, lifted: 0 };
  });
  /** How the picture is placed: how much smaller it is to stay clear of the settings, and how far aside, in millimetres. */
  const frame = { scale: 1, x: 0, y: 0 };

  const isTall = () => scene.view.y > scene.view.x * 1.05;
  const textShare = () => Math.max(TEXT, (TEXT_PIXELS * scene.pixel) / scene.view.y);
  const laidSize = () => {
    const { width, height } = isTall() ? model.layouts.tall : model.layouts.wide;
    return Math.min((scene.view.x * 0.94) / width, (scene.view.y * (0.95 - textShare())) / height);
  };

  /** Sends the dots along the way of the power, wherever its wheels are now. */
  function sendPower(works: Works, size: number) {
    const dots = scene.dots;
    let i = 1;
    for (let d = 0; d < dots.count; d++) {
      const far = ((d / dots.count + works.travelled / ROUND) % 1) * length;
      if (far < way[i - 1].far) i = 1;
      while (way[i].far < far) i++;
      for (const k of [0, 1]) {
        const { part, at } = way[i - 1 + k];
        ends[k].copy(at).multiplyScalar(size).applyQuaternion(wholeTurn).add(scene.pieces.get(part)!.body.position);
      }
      const [from, to] = [way[i - 1].far, way[i].far];
      ends[0].lerp(ends[1], (far - from) / Math.max(1e-6, to - from));
      dots.setXYZ(d, ends[0].x, ends[0].y, ends[0].z);
    }
    dots.needsUpdate = true;
    scene.dot = DOT * size;
  }

  /** How the movement is held by itself. Whole, it is seen the way the photo it is lit from was taken. */
  function tilt(scroll: number) {
    const tall = isTall();
    const apart = smoothstep(scroll, ...APART);
    if (seen) {
      euler.set(
        lerp(seen.high - Math.PI / 2, rad(tall ? -64 : -14), apart),
        lerp(0, rad(tall ? 8 : 62), apart),
        lerp(seen.turned, rad(tall ? 4 : -6), apart),
      );
      return;
    }
    euler.set(
      rad(lerp(-3, tall ? -64 : -14, apart)),
      rad(lerp(tall ? 2 : -9, tall ? 8 : 62, apart)),
      rad(lerp(-6, tall ? 4 : -6, apart)),
    );
  }

  /** Which side of what is in front is seen: 1 the one its axis points out of, else -1. */
  function side(scroll: number, hands: Hands) {
    tilt(scroll);
    if (hands.part) own.copy(HOLD).premultiply(hands.views.at(-1)!.turned);
    else own.setFromEuler(euler).premultiply(hands.whole);
    return sideways.copy(AXIS).applyQuaternion(own).z < 0 ? -1 : 1;
  }

  /** Which way things fall in the movement: it is held up in front of the visitor, so down is down the screen. */
  function falls(scroll: number, hands: Hands, into: Vector3) {
    tilt(scroll);
    own.identity().slerp(hands.whole, turnable(scroll));
    const spun = hands.spun * turnable(scroll);
    spin.setFromEuler(euler).premultiply(own).multiply(turn.setFromAxisAngle(AXIS, spun)).invert();
    return into.set(0, -1, 0).applyQuaternion(spin);
  }

  /** Which way the rotor's axle points, in what the visitor turns. */
  function axis(scroll: number, into: Vector3) {
    tilt(scroll);
    return into.copy(AXIS).applyEuler(euler);
  }

  function show(scroll: number, works: Works, hands: Hands) {
    const { x: width, y: height } = scene.view;
    const tall = isTall();
    const apart = smoothstep(scroll, ...APART);
    const laid = smoothstep(scroll, ...LAID);
    tilt(scroll);

    // As large as the row of parts allows, however far they have come by now.
    // The row opens little by little, so the first parts stay close to the rest.
    const open = lerp(0.35, 1, smoothstep(scroll, 0.1, 0.5));
    let near = Infinity;
    let far = -Infinity;
    for (const room of rooms) {
      room.lifted = room.part.lift * open * progress(room.part.order, scroll, APART, LIFTS);
      near = Math.min(near, room.low + room.lifted);
      far = Math.max(far, room.high + room.lifted);
    }
    const middle = (near + far) / 2;
    const spun = hands.spun * turnable(scroll);
    wholeTurn
      .setFromEuler(euler)
      .premultiply(own.identity().slerp(hands.whole, turnable(scroll)))
      .multiply(spin.setFromAxisAngle(AXIS, spun));
    sideways.copy(CROWN).applyAxisAngle(AXIS, spun).applyQuaternion(own);
    // On a phone the winding crown needs room beside the movement, a little more once it is pulled out.
    const crown = tall && pulled ? 5.5 + 4.5 * apart : 0;
    const text = textShare();
    const raise = height * text * 0.5 * apart;
    const most = Math.min((width * 0.84) / (model.whole + crown), (Math.min(height * 0.97, width) * 0.8) / model.whole);
    const sides = width * 0.485;
    const above = height * lerp(0.5, 0.47, apart);
    const below = height * lerp(0.5, 0.5 - text, apart);
    /** How far the parts reach to one side of the picture at a size of 1. What is near the camera looks larger, so it counts for more. */
    const reach = (x: number, y: number, limit: number) => {
      const way = laidPlace.set(x, y, limit / DISTANCE).applyQuaternion(spin.copy(wholeTurn).invert());
      const across = Math.hypot(way.x, way.y);
      // The crown is no round part, and is drawn out.
      let longest = tall || !pulled ? 0 : way.x * (model.whole / 2 + STEM + DRAWN * apart) - way.z * middle;
      for (const { part, low, high, radius, lifted } of rooms) {
        if (part.slide) continue;
        const depth = (way.z > 0 ? high : low) + lifted - middle;
        longest = Math.max(longest, way.x * part.at[0] + way.y * part.at[1] + across * radius + way.z * depth);
      }
      return longest;
    };
    const fits = 1 - RAISED / DISTANCE;
    const aside = -crown * 0.4 * sideways.x;
    const left = reach(-1, 0, sides) - aside;
    const right = reach(1, 0, sides) + aside;
    // Seen at a slant, the near end of the row reaches further out: taken apart, it moves over until both have the same room.
    const centred = ((left - right) / 2) * apart;
    const size = Math.min(
      most,
      (sides * fits) / Math.max(right + centred, left - centred),
      (above * fits - raise) / reach(0, 1, above),
      (below * fits + raise) / reach(0, -1, below),
    );
    const shift = (aside + centred) * size;
    const flat = laidSize();
    // High above the page, parts would throw shadows larger than themselves.
    const power = works.flow * (1 - smoothstep(scroll, ...POWERS));
    scene.shadow.value = (1 - 0.85 * apart * (1 - laid)) * (1 - hands.open) * (1 - 0.7 * power);

    works.arrange(works.swing() * liveliness(scroll) * (1 - hands.open), smoothstep(scroll, ...LINES_UP));

    for (const piece of scene.pieces.values()) {
      const { part, body, coil } = piece;
      const lift = progress(part.order, scroll, APART, LIFTS);
      works.place(part, place, turn);
      place.z += part.lift * open * lift - middle;
      if (part.slide) {
        // The stem is pulled out as far as there is room for the crown at its end.
        const end = middleOf
          .set(model.whole / 2 + STEM, place.y, place.z)
          .multiplyScalar(size)
          .applyQuaternion(wholeTurn);
        const way = laidPlace
          .set(...part.slide, 0)
          .setLength(pulled * size)
          .applyQuaternion(wholeTurn);
        const looks = 1 - (RAISED + end.z) / DISTANCE;
        const rim = RIM * size;
        const room = Math.min(
          (sides * looks - rim - (end.x + shift) * Math.sign(way.x)) / Math.abs(way.x),
          ((way.y > 0 ? above : below) * looks - rim - (end.y + raise) * Math.sign(way.y)) / Math.abs(way.y),
        );
        const pull = lift * (tall ? 0.25 : clamp(room, 0.1, 1));
        place.set(place.x + part.slide[0] * pull, place.y + part.slide[1] * pull, place.z);
      }
      place.multiplyScalar(size).applyQuaternion(wholeTurn);
      place.x += shift;
      place.y += raise;
      place.z += RAISED;
      turn.premultiply(wholeTurn);
      coil.z = works.winds(part);

      const fly = progress(part.layOrder, scroll, LAID, FLIES);
      if (fly) {
        const [x, y, z] = tall ? part.tall : part.wide;
        laidPlace.set(x, y, -part.under).multiplyScalar(flat);
        laidPlace.y += (height * text) / 2;
        laidTurn.setFromAxisAngle(AXIS, rad(z));
        if (part.face < 0) laidTurn.multiply(OVER);
        place.lerp(laidPlace, fly);
        // Passes over the parts that already lie there.
        place.z += Math.sin(fly * Math.PI) * 8;
        // Turns over once it is clear of the others.
        turn.slerp(laidTurn, ease(clamp(fly * 1.25 - 0.25, 0, 1)));
      }
      body.position.copy(place);
      body.quaternion.copy(turn);
      body.scale.setScalar(lerp(size, flat, fly));
      piece.held = false;
      piece.through = power > 0 && !powered.has(part.name);
      piece.fade.value = (1 - ease(hands.open)) * (piece.through ? lerp(1, GLASS, power) : 1);
    }
    scene.power.value = power * (1 - hands.open);
    if (power) sendPower(works, size);

    for (const { part, near, turned, spun } of hands.views) {
      const piece = scene.pieces.get(part.name)!;
      const { center, radius } = model.geometries.get(part.shape)!.boundingSphere!;
      const room = Math.min(width * 0.94, height * (1 - text) * 0.92) * (1 - HELD / DISTANCE);
      const large = (room / (radius * 2)) * hands.squeezed;
      // The same way up as it lies on the page.
      turn
        .copy(turned)
        .multiply(HOLD)
        .multiply(spin.setFromAxisAngle(ACROSS, rad(part.tip ?? 0)))
        .multiply(spin.setFromAxisAngle(AXIS, spun + rad((tall ? part.tall : part.wide)[2])));
      if (part.face < 0) turn.multiply(OVER);
      middleOf
        .set(...part.pivot)
        .sub(center)
        .multiplyScalar(large)
        .applyQuaternion(turn);
      place.set(0, ((height * text) / 2) * (1 - HELD / DISTANCE), HELD).add(middleOf);
      const by = ease(near);
      piece.held = true;
      piece.fade.value = lerp(piece.fade.value, 1, by);
      piece.body.position.lerp(place, by);
      piece.body.quaternion.slerp(turn, by);
      piece.body.scale.setScalar(lerp(piece.body.scale.x, large, by));
    }
  }

  /**
   * Looks at the picture as large as the visitor wants it. covered: pixels other things take from its sides.
   * share: how much of the room the picture takes while the movement is together. lower: pixels it is further down than it belongs.
   */
  function aim(scroll: number, { zoom, open }: Hands, covered: Covered, share: number, lower: number) {
    const { x: width, y: height } = scene.view;
    const apart = Math.max(smoothstep(scroll, 0.03, 0.3), open);
    const top = lerp(covered.corner, covered.top, apart) * scene.pixel;
    const right = covered.right * scene.pixel;
    const text = height * textShare() * apart;
    const bottom = Math.max(covered.bottom * scene.pixel, text);
    const whole = Math.min(width * 0.95, height);
    // Once it is apart it fills the room, so that its parts are seen well.
    frame.scale =
      lerp(share, 1, smoothstep(scroll, ...GROWS) * (1 - open)) *
      clamp(
        Math.min(
          (width - right) / lerp(whole, width, apart * (1 - open)),
          (height - top - bottom) / lerp(whole, height * (1 - textShare()), apart),
        ),
        SMALLEST,
        1,
      );
    frame.x = right / 2;
    // Apart, the picture already stands higher, above the text.
    frame.y = (top + text * frame.scale - bottom) / 2 + lower * scene.pixel;
    const by = zoom.by * frame.scale;
    // What is nearer to the camera needs less of a step aside.
    const raised = lerp(lerp(RAISED, 0, smoothstep(scroll, ...LAID)), HELD, open);
    const near = 1 - raised / DISTANCE;
    scene.aim(by, (zoom.x + frame.x / by) * near, (zoom.y + frame.y / by) * near);
  }

  /** The part lying at this place on the page, in millimetres from the middle. */
  function partAt(x: number, y: number) {
    const flat = laidSize();
    y -= (scene.view.y * textShare()) / 2;
    let best = 1.6;
    let found = null;
    for (const part of model.parts) {
      const [px, py] = isTall() ? part.tall : part.wide;
      const dx = Math.max(0, Math.abs(x / flat - px) - part.half[0]);
      const dy = Math.max(0, Math.abs(y / flat - py) - part.half[1]);
      const away = Math.hypot(dx, dy) + Math.max(...part.half) * 0.01;
      if (away < best) [best, found] = [away, part];
    }
    return found;
  }

  return { show, aim, falls, axis, side, frame, partAt };
}
