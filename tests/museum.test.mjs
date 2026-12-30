import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Quaternion, Vector3 } from 'three';
import { lib, museum } from './helpers/lib.mjs';
const { anglesAt, MOTIONS } = await museum('exhibit-motion');
const { createExhibitWorks } = await museum('exhibit-works');
const { EXHIBITS } = await museum('exhibits');
const { createWorks } = await museum('../movement/movement-works');
const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-9, `${why}: ${a} is not ${b}`);

// Tooth counts of ../movement-maker/tourbillon-<name>.mjs.
const rolls = {
  blue: ({ cage1, cage2, cage3, gallery }) => {
    near(cage1 * 40, -cage2 * 60, 'the bell rolls on the upright ring');
    near(cage2 * 30, (cage3 - gallery) * 100, 'the side wheel rolls on the gallery');
  },
  silver: ({ cage1, cage2, cage3, gallery, escape }) => {
    near(cage1 * 96, cage2 * 24, 'the bell rolls on the drum');
    near(cage2 * 36, -(cage3 - gallery) * 120, 'the side wheel rolls on the gallery');
    near(escape * 9, cage1 * 81, 'the pinion of the escape wheel rolls on the fixed wheel');
  },
  gold: ({ cage1, escape }) => {
    near(escape * 12, cage1 * 120, 'the pinion of the escape wheel rolls on the fixed wheel');
  },
};
near(anglesAt(MOTIONS.gold, 5).cage1, -6, 'the cage with the seconds goes clockwise');

const seconds = { blue: [8, 12, 20], silver: [60, 15, 50], gold: [60], twin: [], coaxial: [] };

for (const [name, kind] of Object.entries(MOTIONS)) {
  const start = anglesAt(kind, 0);
  seconds[name].forEach((s, i) => {
    const cage = `cage${i + 1}`;
    near(
      Math.abs(anglesAt(kind, s * kind.beats)[cage] - start[cage]),
      360,
      `${name}: ${cage} turns once in ${s} seconds`,
    );
  });
  for (let beats = 0; beats < 20; beats += 0.07) rolls[name]?.(anglesAt(kind, beats));
}

// The balances without a cage: a tooth passes with every full swing, 6 petals one way and 8 teeth the other.
for (const [kind, tooth] of [
  [MOTIONS.twin, 60],
  [MOTIONS.coaxial, -45],
])
  near(anglesAt(kind, 7.5).escape - anglesAt(kind, 5.5).escape, tooth, 'one tooth passes');

// A cage that tips over comes upright without a leap, however long it has run, and its parts then stand in one line.
const works = createExhibitWorks(MOTIONS.silver);
const top = { name: 'top', at: [0, 0, 5], on: 'cage2' };
const at = () => {
  const place = new Vector3();
  works.place(top, place, new Quaternion());
  return place;
};
const run = (seconds) => works.step(seconds, { playing: true, speed: 1 }, 1, false);
for (const from of [3, 7.4, 100, 3600]) {
  run(from);
  works.arrange(0, 0);
  let last = at();
  for (let lined = 0; lined <= 1; lined += 1 / 64) {
    run(1 / 60);
    works.arrange(0, lined);
    const now = at();
    assert.ok(now.distanceTo(last) < 0.7, `no leap at ${lined}: ${now.distanceTo(last)}`);
    last = now;
  }
  near(last.z, 5, 'upright');
}

// The movement with two escape wheels lets both of them, and the wheel that drives them, go on together.
{
  const parts = [
    { name: 'a', at: [0, 0, 0], on: 'escape' },
    { name: 'b', at: [0, 0, 0], on: 'escape', turns: -1 },
    { name: 'gear', at: [0, 0, 0], on: 'escape', turns: -0.3 },
  ];
  const twin = createWorks({ parts, shown: { time: 0, date: 1 }, escapement: 'twin' });
  const turns = () =>
    parts.map((part) => {
      const turn = new Quaternion();
      twin.place(part, new Vector3(), turn);
      return turn;
    });
  const before = turns();
  twin.step(0.2, { playing: true, speed: 1 }, 1, false);
  const after = turns();
  [60, 60, 18].forEach((degrees, i) => {
    const turned = (before[i].angleTo(after[i]) * 180) / Math.PI;
    assert.ok(Math.abs(turned - degrees) < 1e-4, `${parts[i].name}: ${turned} in two beats, not ${degrees}`);
  });
}

// The co-axial wheel goes on by a tooth with every full swing, at 7 beats a second.
{
  const part = { name: 'wheel', at: [0, 0, 0], on: 'escape' };
  const works = createWorks({ parts: [part], shown: { time: 0, date: 1 }, escapement: 'coaxial' });
  const turn = () => {
    const now = new Quaternion();
    works.place(part, new Vector3(), now);
    return now;
  };
  const before = turn();
  works.step(2 / 7, { playing: true, speed: 1 }, 1, false);
  const turned = (before.angleTo(turn()) * 180) / Math.PI;
  assert.ok(Math.abs(turned - 45) < 1e-4, `the co-axial wheel: ${turned} in two beats, not 45`);
}

// Every exhibit names the watches it is in, and the catalogue has those that lead to a search.
const { WATCHES, watchRoute } = await museum('exhibit-watches');
const { searchCatalog } = await lib('catalog');
for (const { id } of EXHIBITS) {
  assert.ok(WATCHES[id]?.watches.length, `${id}: its watches`);
  for (const watch of WATCHES[id].watches) {
    const route = watchRoute(watch);
    if (route) assert.ok(searchCatalog({ ...route, pageSize: 1 }).items.length, `${id}: finds ${watch.name}`);
  }
}

// Every exhibit has a model whose parts can all be named, and no name of a brand but where the page says so itself.
const BRANDS =
  /rolex|omega|patek|audemars|vacheron|mb&f|peacock|breguet|zenith|seiko|cartier|parachrom|syloxi|nivarox|microstella|paraflex|incabloc|maltese/i;
for (const { id, kind, model, motion } of EXHIBITS) {
  const file = gunzipSync(readFileSync(`public${model}`));
  const { parts, groups, chapters, layouts, whole } = JSON.parse(file.subarray(4, 4 + file.readUInt32LE(0)));
  assert.equal(kind === 'movement', !motion, `${id}: only the movement has works of its own`);
  assert.ok(whole > 0 && layouts.wide.width > 0 && layouts.tall.width > 0, `${id}: its size`);
  assert.equal(chapters[0].from, 0, `${id}: starts with a text`);
  assert.ok(parts.length >= 10, `${id}: ${parts.length} parts`);
  assert.match(chapters.at(-1).text, new RegExp(`\\b${parts.length} parts`), `${id}: the text counts its parts`);
  for (const p of parts) {
    assert.ok(p.label && p.about && groups.includes(p.group), `${id}: ${p.name} can be read about`);
    assert.ok([p.order, p.lift, p.layOrder, ...p.wide, ...p.tall].every(Number.isFinite), `${id}: ${p.name} has a way`);
  }
  const words = JSON.stringify([parts.map((p) => [p.label, p.about]), chapters, groups]);
  if (motion) assert.doesNotMatch(words, BRANDS, `${id}: no brand`);
}
