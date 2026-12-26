import assert from 'node:assert/strict';
import { lib } from './helpers/lib.mjs';
const { yearChoices, yearRange, yearColumns } = await lib('chart-years');
const at = (d) => +new Date(d);

const many = Array.from({ length: 60 }, (_, i) => `${2024 + (i % 3)}-05-01`);
assert.deepEqual(yearChoices(many), [2026, 2025, 2024], 'newest year first');
assert.deepEqual(yearChoices(many.slice(0, 20)), [], 'few listings: no years');
assert.deepEqual(yearChoices(Array(60).fill('2026-05-01')), [], 'one year: nothing to choose');

const limit = { start: at('2023-10-01'), end: at('2026-12-25') };
assert.deepEqual(yearRange(2025, limit), { start: at('2025-01-01'), end: at('2026-01-01') - 1 });
assert.deepEqual(yearRange(2023, limit), { start: limit.start, end: at('2024-01-01') - 1 }, 'starts at the first data');
assert.deepEqual(yearRange(2026, limit), { start: at('2026-01-01'), end: limit.end }, 'ends today');

const columns = yearColumns(limit);
assert.deepEqual(
  columns.map((c) => c.year),
  [2023, 2024, 2025, 2026],
);
assert.equal(columns[0].start, limit.start);
assert.equal(columns.at(-1).end, limit.end);
console.log('Graph years: choices, ranges and columns are right.');
