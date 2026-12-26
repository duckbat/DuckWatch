import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { lib } from './helpers/lib.mjs';
const { splitName } = await lib('watch-name');

const cases = [
  [
    'Rolex',
    'Submariner Date 41 Stainless Steel / Black / Green Cerachrom',
    'Submariner Date 41',
    'Steel · Black · Green Cerachrom',
  ],
  [
    'Rolex',
    'Submariner No-Date 41 / Stainless Steel / Black / Cerachrom',
    'Submariner No-Date 41',
    'Steel · Black · Cerachrom',
  ],
  [
    'Rolex',
    'Cosmograph Daytona Stainless Steel - Cerachrom / White / Oyster',
    'Cosmograph Daytona',
    'Steel · Cerachrom · White · Oyster',
  ],
  ['Rolex', 'Perpetual 1908 39 Platinum / Ice Blue', 'Perpetual 1908 39', 'Platinum · Ice Blue'],
  [
    'Patek Philippe',
    'Patek Philippe Aquanut Luce Haute Joaillerie Rose Gold / Diamond',
    'Aquanut Luce Haute Joaillerie',
    'Rose Gold · Diamond',
  ],
  ['Seiko', 'Prospex', 'Prospex', ''],
  ['Bremont', 'U-2/DLC', 'U-2/DLC', ''],
  ['Casio', 'DW-6900BR-5 Brown Gold', 'DW-6900BR-5 Brown Gold', ''],
];
for (const [brand, name, title, detail] of cases) assert.deepEqual(splitName({ brand, name }), { title, detail }, name);

const files = (await readdir('data/catalog/shards')).filter((f) => f.endsWith('.json'));
for (const f of files)
  for (const m of JSON.parse(await readFile(`data/catalog/shards/${f}`, 'utf8')))
    assert(splitName(m).title, `${m.brand} ${m.name} has no title`);
console.log('Card names split into model and details; every catalog watch keeps a title.');
