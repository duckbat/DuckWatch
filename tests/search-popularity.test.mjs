import assert from 'node:assert/strict';
import { lib } from './helpers/lib.mjs';

const {
  searchCatalog,
  materialOf,
  filterDial,
  sizeRangeOf,
  modelLines,
  mostTracked,
  allModels,
  variantsOf,
  variantLabel,
  dialOf,
} = await lib('catalog');

// Grouping: one result per base reference; the 126200 Datejust's dials collapse into one card with a variant count.
const dj = allModels.filter((m) => m.reference.startsWith('126200-'));
assert.ok(dj.length > 10);
const grouped = searchCatalog({ q: '126200', pageSize: 50 }).items;
assert.equal(grouped.length, 1);
assert.equal(grouped[0].variants, dj.length);
assert.equal(searchCatalog({ q: '126200', pageSize: 50, group: false }).items.length, dj.length);
// A specific variant query shows that variant as the card.
assert.equal(searchCatalog({ q: '126200-0006' }).items[0].reference, '126200-0006');

// Order: most market data first, then fewer, then none; an exact reference stays on top.
const subs = searchCatalog({ q: 'rolex submariner', pageSize: 50 }).items;
const quiet = subs.at(-1),
  mid = subs.at(-2);
const ranked = searchCatalog({
  q: 'rolex submariner',
  pageSize: 50,
  popularity: new Map([
    [quiet.id, 40],
    [mid.id, 5],
  ]),
}).items;
assert.deepEqual(
  ranked.slice(0, 2).map((m) => [m.id, m.priced]),
  [
    [quiet.id, 40],
    [mid.id, 5],
  ],
);
assert.equal(ranked[2].priced, undefined);
const variant = allModels.find((m) => m.reference === '116610LV-0002' || m.reference === '116610lv-0002');
const exact = searchCatalog({ q: '124060', popularity: new Map([[variant.id, 500]]) }).items;
assert.ok(exact[0].reference.startsWith('124060')); // 500 prices elsewhere cannot outrank the exact reference.

// Model lines in the menu: most market data first, and each line opens exactly its own watches.
const lines = modelLines('Rolex', new Map([[quiet.id, 40]]));
assert.equal(lines[0].family, 'Submariner');
assert.ok(lines.every((l) => !/ watches\d+$/.test(l.family)));
const inLine = searchCatalog({ brand: 'Rolex', family: 'Submariner', pageSize: 500, group: false });
assert.equal(inLine.total, lines[0].count);
assert.ok(inLine.items.every((m) => m.brand === 'Rolex' && m.family === 'Submariner'));
assert.deepEqual(modelLines('No such brand'), []);

// Nicknames find watches whose catalog name does not have them, and are shown with the result.
const nick = (q) => searchCatalog({ q, pageSize: 500, group: false }).items;
assert.ok(nick('rolex wimbledon dial').some((m) => m.reference === '126200-0017'));
assert.ok(nick('wimbledon').every((m) => m.nickname === 'Wimbledon' && /slate/i.test(m.name)));
assert.ok(nick('rolex hulk').every((m) => /^116610LV/i.test(m.reference)));
assert.ok(nick('batman').some((m) => m.nickname === 'Batgirl')); // The Jubilee version is searched by both names.
assert.ok(nick('root beer').some((m) => m.reference.startsWith('126711CHNR')));
assert.ok(nick('speedy').every((m) => m.brand === 'Omega'));
assert.ok(nick('dial').length === 0 || nick('dial').every((m) => /dial/i.test(m.name)));

// Result filters: dial colour, case material and card price; the choices list what the unfiltered results contain.
const named = (name) => materialOf({ id: 'ref-test', brand: 'Test', reference: 'none', name });
const dialNamed = (name) => filterDial({ name });
assert.equal(dialNamed('Submariner Date 41 Stainless Steel / Black / Green Cerachrom'), 'black');
assert.equal(dialNamed('Nautilus 5980 Blue'), 'blue');
assert.equal(dialNamed('Speedmaster 57 Red Gold / Strap'), null); // Gold is not a dial colour.
assert.equal(dialNamed('La Grande Classique Quartz 37 Yellow'), null);
assert.equal(dialNamed('Black Bay Red / Bracelet'), null); // The red is the bezel.
assert.equal(named('Submariner No-Date / Stainless Steel / Black / Cerachrom'), 'Steel');
assert.equal(named('Navitimer 1 Chronograph 41 Stainless Steel / Red Gold / Black'), 'Steel and gold');
assert.equal(named('Datejust 36 Rolesor Yellow Domed / Oyster'), 'Steel and gold');
assert.equal(named('Seamaster 300 Sedna Gold / Black'), 'Rose gold');
assert.equal(named('Heritage Black Bay P01'), null);
const line = { brand: 'Rolex', family: 'Submariner', pageSize: 500, group: false };
const all = searchCatalog(line);
assert.ok(all.filters.dials.includes('blue') && all.filters.materials.includes('Steel'));
const blackSteel = searchCatalog({ ...line, dial: 'black', material: 'Steel' });
assert.ok(blackSteel.total > 0 && blackSteel.total < all.total);
assert.ok(blackSteel.items.every((m) => filterDial(m) === 'black' && materialOf(m) === 'Steel'));
assert.deepEqual(blackSteel.filters, all.filters);
const prices = new Map([
  [all.items[0].id, 9000],
  [all.items[1].id, 15000],
]);
const priceOf = (m) => prices.get(m.id);
const ids = (range) => searchCatalog({ ...line, ...range, priceOf }).items.map((m) => m.id);
assert.deepEqual(ids({ max: 10000 }), [all.items[0].id]); // Watches without a price are left out.
assert.deepEqual(ids({ min: 9000, max: 15000 }).length, 2);
assert.equal(searchCatalog({ ...line, priceOf }).total, all.total);

// Several values of one filter widen it, other filters narrow it; each count is the total that choice gives.
const sized = (size) => sizeRangeOf({ name: 'Test', size });
assert.deepEqual(['33.9 mm', '36.50 mm', '40.00 mm', '46 mm', '400.00 mm', 'N/A mm', '', undefined].map(sized), [
  'under-34',
  '34-36',
  '40-42',
  'over-45',
  null,
  null,
  null,
  null,
]);
{
  const priceOf = (m) => (m.reference.length % 3 ? 1000 * m.reference.length : undefined);
  const popularity = new Map(allModels.filter((_, i) => i % 7 === 0).map((m, i) => [m.id, i % 50]));
  const search = (more) => searchCatalog({ q: 'diver', priceOf, popularity, counts: true, ...more });
  const params = { brands: 'brand', families: 'family', sizes: 'size', dials: 'dial', materials: 'material' };
  for (const chosen of [
    {},
    { brand: ['Omega', 'Seiko'], dial: ['blue', 'black'] },
    { brand: 'Omega', size: ['40-42', '43-45'], min: 9000, max: 20000 },
  ]) {
    const { facets } = search(chosen);
    for (const [facet, param] of Object.entries(params))
      for (const { value, count } of facets[facet])
        assert.equal(count, search({ ...chosen, [param]: value }).total, `${param} ${value}`);
    const { min, max, ...unpriced } = chosen;
    assert.equal(facets.prices.count, search({ ...unpriced, min: 0 }).total);
  }
  assert.equal(search({}).facets.families.length, 0);
  assert.ok(search({ brand: 'Omega' }).facets.families.length > 1);
  const totals = [['blue'], ['black'], ['blue', 'black']].map((dial) => search({ dial, group: false }).total);
  assert.equal(totals[0] + totals[1], totals[2]);
  assert.equal(searchCatalog({ q: 'diver' }).facets, undefined);
}

// Brand browsing without a query also puts watches with data first.
const tudor = allModels.filter((m) => m.brand === 'Tudor' && m.id.startsWith('ref-'));
assert.equal(
  searchCatalog({ brand: 'Tudor', pageSize: 5, popularity: new Map([[tudor.at(-1).id, 3]]) }).items[0].id,
  tudor.at(-1).id,
);

// Most tracked: one entry per base reference, highest counts first, unknown IDs ignored.
const sub = allModels.filter((m) => m.reference === '124060' || m.reference === '124060-0001');
const top = mostTracked(
  new Map([
    [sub[0].id, 36],
    [sub[1].id, 36],
    [tudor[0].id, 50],
    ['missing', 99],
  ]),
  5,
);
assert.deepEqual(
  top.map((m) => m.priced),
  [50, 36],
);

// Variants: starter duplicates are not listed; labels say what differs; dial colors come from the catalog name.
assert.ok(variantsOf(sub.find((m) => m.reference === '124060')).every((m) => m.id.startsWith('ref-')));
const v6 = dj.find((m) => m.reference === '126200-0006');
assert.equal(variantLabel(v6, variantsOf(v6)), 'Blue · Oyster');
assert.equal(dialOf(v6), 'blue');
console.log(
  `Search checks passed: ${dj.length} Datejust 36 variants grouped, data-first order, exact reference on top, variant labels.`,
);

// Dial matching for the dial-specific price.
const { namesDial } = await lib('collectors/matching/dial');
assert.ok(namesDial('Rolex Datejust 36 126200 blue dial', v6.name));
assert.ok(namesDial('Rolex 126200 sininen taulu', v6.name)); // Finnish "blue dial"
assert.ok(!namesDial('Rolex 126200 full set 2023', v6.name)); // dial not stated
assert.ok(!namesDial('Rolex 126200 green dial', v6.name));
assert.ok(!namesDial('Rolex 126200 black dial blue strap', v6.name));
console.log('Dial checks passed.');

// Popular Datejust families expose their complete catalog, including late suffixes and motif/diamond variants.
for (const [ref, minimum] of [
  ['126234', 50],
  ['126200', 21],
  ['126231', 38],
  ['126233', 39],
  ['126300', 28],
  ['126334', 36],
  ['126331', 22],
  ['126333', 22],
]) {
  const members = allModels.filter((m) => m.brand === 'Rolex' && m.reference.startsWith(ref + '-'));
  assert.ok(members.length >= minimum, ref);
  assert.equal(variantsOf(members[0]).length, members.length);
  assert.equal(variantsOf(members.at(-1)).length, members.length);
}
const datejust = (ref) => allModels.find((m) => m.brand === 'Rolex' && m.reference === ref);
const palm = datejust('126234-0047'),
  fluted = datejust('126234-0049'),
  plain = datejust('126234-0017');
for (const suffix of ['0047', '0048', '0049', '0050', '0055', '0056', '0057', '0058', '0072'])
  assert.ok(variantsOf(plain).some((m) => m.reference === `126234-${suffix}`));
assert.equal(variantLabel(palm, variantsOf(palm)), 'Green - Palm motif · Jubilee');
assert.equal(variantLabel(fluted, variantsOf(fluted)), 'Blue fluted motif · Jubilee');
assert.ok(!namesDial('Rolex 126234 green dial', palm.name));
assert.ok(namesDial('Rolex 126234 green Palm motif dial', palm.name));
assert.ok(!namesDial('Rolex 126234 blue dial fluted bezel', fluted.name));
assert.ok(namesDial('Rolex 126234 blue fluted motif dial', fluted.name));
assert.ok(!namesDial('Rolex 126234 blue fluted motif dial', plain.name));
assert.ok(namesDial('Rolex 126234 blue dial fluted bezel', plain.name));
assert.ok(!namesDial('Rolex 126234 green Palm motif dial', datejust('126234-0055').name));
assert.ok(namesDial('Rolex 126234 green Palm motif diamond dial', datejust('126234-0055').name));
assert.ok(!namesDial('Rolex 126234 blue fluted motif dial', datejust('126234-0057').name));
assert.ok(namesDial('Rolex 126234 blue fluted motif diamond dial', datejust('126234-0057').name));
const { classifyIdentity } = await lib('collectors/matching/structured');
assert.equal(
  classifyIdentity('Rolex Datejust blue fluted motif dial', fluted, {
    brand: 'Rolex',
    reference: '126234-0049',
    dial: 'blue',
  }),
  'exact',
);
assert.equal(
  classifyIdentity('Rolex Datejust blue fluted motif dial', plain, {
    brand: 'Rolex',
    reference: '126234-0017',
    dial: 'blue',
  }),
  'similar',
);
console.log('Complete Datejust variant groups and Palm/fluted dial matching passed.');

// Card prices: the all-dials 1-year median in EUR, cross-posts once, outliers out, old prices ignored.
const { regionalPrice, summarizeMarkets } = await lib('market-archive/summary');
const now = Date.parse('2026-11-08T12:00:00Z');
const row = (price, extra = {}) => ({
  modelId: 'm',
  price,
  currency: 'EUR',
  status: 'asking',
  match: 'reference',
  sourceId: 'watchrecon',
  observedAt: '2026-11-01',
  listedAt: '2026-10-20',
  title: `Rolex 126200 ad ${price}`,
  ...extra,
});
const fx = { date: '2026-11-07', rates: { EUR: 1, SEK: 11 } };
const s = summarizeMarkets(
  [
    row(9000),
    row(9200),
    row(8800, { currency: 'SEK', price: 96800 }),
    row(9100, { match: 'similar' }),
    row(90000),
    row(9000, { listedAt: '2024-01-01' }),
    row(9050),
  ],
  fx,
  now,
).get('m');
assert.equal(s.priced, 6); // the archived "similar" (other-dial) listing counts toward the price, not toward ranking
assert.equal(s.count, 5); // 2024 price too old, 90 000 outlier dropped
assert.equal(s.priceEur, 9050);

// Card prices of the chosen regions: overlapping regions count a seller once, and outliers are judged per choice.
const world = summarizeMarkets(
  [
    ...[8000, 8100, 8200].map((p) => row(p, { country: 'FI' })),
    ...[8300, 8400].map((p) => row(p, { country: 'DE' })),
    ...[9900, 10000, 10100].map((p) => row(p, { country: 'US' })),
    row(20000, { country: 'DE' }),
    row(9000),
  ],
  fx,
  now,
).get('m').countryPrices;
assert.deepEqual(world.DE.toSorted(), [20000, 8300, 8400]);
assert.deepEqual(regionalPrice(world, ['EU']), { priceEur: 8200, count: 5 });
assert.deepEqual(regionalPrice(world, ['EU', 'Nordic']), regionalPrice(world, ['EU']));
assert.deepEqual(regionalPrice(world, ['Nordic', 'US']), { priceEur: 9050, count: 6 });
assert.equal(regionalPrice(world, ['JP']), null);
console.log('Card price summary checks passed.');
