import assert from 'node:assert/strict';
import { lib } from './helpers/lib.mjs';
const { mergeListings, mergeOffers, uncheckedBy } = await lib('market-archive/listings');
const { collectReddit } = await lib('collectors/services/reddit');
const { collectRecommerce } = await lib('collectors/services/recommerce');

const listing = (sourceId, extra = {}) => ({
  sourceId,
  url: `https://x.test/${sourceId}`,
  title: 'Rolex 126200',
  country: 'FI',
  currency: 'EUR',
  price: 8000,
  status: 'asking',
  match: 'exact',
  observedAt: '2026-12-01',
  ...extra,
});
const chips = (o) => Object.entries(o).map(([id, status]) => ({ id, status }));
const day1 = '2026-12-01T10:00:00Z',
  day2 = '2026-12-02T10:00:00Z';
const stored = mergeListings(
  [],
  ['ebay', 'tori', 'finn', 'reddit'].map((s) => listing(s)),
  day1,
);
const goneAfter = (sources, now = day2) =>
  mergeListings(stored, [], now, uncheckedBy(chips(sources), 'listing', now))
    .filter((l) => l.archived)
    .map((l) => l.sourceId);

// Only sources that answered can say a listing is gone.
assert.deepEqual(goneAfter({ ebay: 'credentials_required', tori: 'error', finn: 'ok', watchrecon: 'ok' }), [
  'finn',
  'reddit',
]);
// Without API keys Reddit posts come from WatchRecon: its answer counts, not Reddit's own (always blocked) chip.
const noKeys = { id: 'reddit', status: 'blocked', via: 'watchrecon' };
const redditGone = (...sources) => !uncheckedBy(sources, 'listing', day2)(stored.find((l) => l.sourceId === 'reddit'));
assert.equal(redditGone(noKeys, { id: 'watchrecon', status: 'ok' }), true);
assert.equal(redditGone(noKeys, { id: 'watchrecon', status: 'error' }), false);
// With keys, Reddit's own failure keeps its posts.
assert.equal(redditGone({ id: 'reddit', status: 'error' }, { id: 'watchrecon', status: 'ok' }), false);
const chip = (await collectReddit({ id: 'm', brand: 'Rolex', reference: '126200', name: 'Datejust' }, ['q'], {}))
  .sources[0];
assert.equal(chip.via, 'watchrecon');
assert.deepEqual(goneAfter({ ebay: 'ok', tori: 'ok', finn: 'ok', reddit: 'blocked', watchrecon: 'error' }), [
  'ebay',
  'tori',
  'finn',
]);
// A source that stays silent for more than two weeks does not keep its listings for sale.
assert.deepEqual(
  goneAfter({ ebay: 'error', tori: 'blocked', finn: 'error', watchrecon: 'error' }, '2026-12-20T10:00:00Z').length,
  4,
);
// The two weeks count from when the listing was last seen, not from the day a forum post was written.
const oldPost = { sourceId: 'timezone', observedAt: '2026-11-01', lastSeenAt: day1 };
assert.equal(uncheckedBy(chips({ watchrecon: 'error' }), 'listing', day2)(oldPost), true);
// A listing already gone stays gone.
const gone = mergeListings(stored, [], day2);
assert(mergeListings(gone, [], day2, () => true).every((l) => l.archived));

// Shop offers: a failed shop keeps its offer, without inventing a price for a day it was not seen.
const offers = mergeOffers([], [listing('keskisenkello'), listing('ebay')], day1);
const after = mergeOffers(
  offers,
  [],
  day2,
  uncheckedBy(chips({ keskisenkello: 'error', ebay: 'error', 'ebay-new': 'ok' }), 'offer', day2),
);
assert.deepEqual(
  after.map((o) => [o.sourceId, Boolean(o.archived), o.history.map((h) => h.date)]),
  [
    ['keskisenkello', false, ['2026-12-01']],
    ['ebay', true, ['2026-12-01']],
  ],
);

// One failed query out of two is reported as a failure, not as a complete answer.
const realFetch = globalThis.fetch;
globalThis.fetch = async (url) =>
  /second/.test(String(url))
    ? new Response('<script id="seoStructuredData"></script>')
    : new Response('unavailable', { status: 500 });
try {
  const { sources } = await collectRecommerce({ id: 'm', brand: 'Rolex', reference: '126200', name: 'Datejust' }, [
    'first',
    'second',
  ]);
  assert(sources.every((s) => s.status === 'error'));
} finally {
  globalThis.fetch = realFetch;
}
console.log('Failed-source checks passed: a source that did not answer never makes its listings disappear.');
