// The collection flow around the collectors: locks, refused collections and a spent eBay budget. Every source is a stub.
import assert from 'node:assert/strict';
import { testD1 } from './helpers/d1.mjs';
import { lib, workers } from './helpers/lib.mjs';

const { env, background } = await workers();
const { sqlite, binding, db } = testD1();
env.DB = binding;
const { watchMarket, MARKET_OWNER: M } = await lib('market-archive/watch-market');
const { runScheduledRefresh } = await lib('market-archive/scheduled-refresh');
const { EBAY_DAILY_CALLS } = await lib('market-archive/ebay-limits');
const { MATCHING_VERSION } = await lib('market-archive/storage');
const { mergeListings } = await lib('market-archive/listings');
const { writeArchive } = await lib('market-archive/tables');
const { popularModels } = await lib('market-archive/refresh-plan');

// Every marketplace answers with an empty page, so a listing that is not returned is gone.
let requests = 0;
globalThis.fetch = async () => {
  requests++;
  return new Response('<script id="seoStructuredData"></script>');
};

const model = { id: 'sub', brand: 'Rolex', reference: '124060-0001', name: 'Submariner No-Date 41 / Black' };
const listing = (sourceId, url) => ({
  modelId: 'sub',
  sourceId,
  url,
  title: 'Rolex Submariner 124060',
  country: 'FI',
  currency: 'EUR',
  price: 9000,
  status: 'asking',
  condition: 'used',
  sellerType: 'private',
  contents: 'unknown',
  match: 'reference',
  observedAt: twoDaysAgo.slice(0, 10),
  collectedAt: twoDaysAgo,
});
const twoDaysAgo = new Date(Date.now() - 2 * 86_400_000).toISOString();
const store = (id) =>
  writeArchive(
    db,
    M,
    { ...model, id },
    {
      modelId: id,
      matchingVersion: MATCHING_VERSION,
      collectorVersion: 2,
      fetchedAt: twoDaysAgo,
      partial: false,
      listings: mergeListings(
        [],
        [listing('tori', 'https://www.tori.fi/1'), listing('ebay', 'https://www.ebay.com/itm/123456789012')],
        twoDaysAgo,
      ),
      retailOffers: [],
      sources: [{ id: 'ebay', name: 'eBay', status: 'ok', count: 1 }],
      threads: [],
      note: '',
    },
    new Map(),
    null,
  );
const locks = () => sqlite.prepare("SELECT COUNT(*) n FROM records WHERE kind = 'market-lock'").get().n;
const refuse = async () => {
  throw new Error('Too many price checks.');
};

// A refused first collection asks no source, reports why and leaves no lock behind.
await assert.rejects(watchMarket(model, M, false, { beforeCollect: refuse }), /Too many price checks/);
assert.deepEqual([requests, locks()], [0, 0]);

// Stored prices are shown even when a newer collection is refused; an explicit refresh is not.
await store('stored');
const stored = { ...model, id: 'stored' };
assert.equal((await watchMarket(stored, M, false, { beforeCollect: refuse })).listings.length, 2);
await assert.rejects(watchMarket(stored, M, true, { beforeCollect: refuse }), /Too many price checks/);
assert.deepEqual([requests, locks()], [0, 0]);

// While someone else collects, a visitor gets the stored prices without using up one of their price checks.
const lock = sqlite.prepare('INSERT INTO records (id, owner, kind, payload) VALUES (?, ?, ?, ?)');
for (const id of ['stored', 'sub'])
  lock.run(`market-lock:${M}:${id}`, M, 'market-lock', JSON.stringify({ expiresAt: Date.now() + 60_000 }));
let checks = 0;
const count = async () => void checks++;
assert.equal((await watchMarket(stored, M, false, { beforeCollect: count })).fetchedAt, twoDaysAgo);
await assert.rejects(watchMarket(model, M, false, { beforeCollect: count }), /being collected/);
assert.deepEqual([checks, locks()], [0, 2]);
sqlite.exec("DELETE FROM records WHERE kind = 'market-lock'");

// With today's eBay calls used up, its listing stays for sale with the day it was really last seen; Tori's is gone.
const today = new Date().toISOString().slice(0, 10);
lock.run(`ebay-usage:${today}`, M, 'ebay-usage', JSON.stringify({ date: today, calls: EBAY_DAILY_CALLS }));
const shown = await watchMarket(stored, M, false, { revalidateInBackground: true });
assert.deepEqual([shown.refreshing, shown.fetchedAt], [true, twoDaysAgo]);
await Promise.all(background);
const after = await watchMarket(stored, M);
assert(after.fetchedAt > twoDaysAgo);
assert.deepEqual(after.listings.map((l) => [l.sourceId, Boolean(l.archived), l.lastSeenAt]).sort(), [
  ['ebay', false, twoDaysAgo],
  ['tori', true, twoDaysAgo],
]);
assert.match(after.sources.find((s) => s.id === 'ebay').message, /eBay API calls are used up/);
assert.equal(locks(), 0);

// The scheduled run drops finished rate-limit minutes and collects one popular watch.
lock.run('rate:live:ip:1:29000000', 'ip:1', 'rate-limit', '3');
const { refreshed } = await runScheduledRefresh(1);
assert.equal(refreshed.length, 1);
assert.equal(refreshed[0].error, undefined);
assert(popularModels(new Set()).some((m) => m.id === refreshed[0].modelId));
assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM records WHERE kind = 'rate-limit'").get().n, 0);

console.log('Collection checks passed: refused, locked and eBay-less collections keep what is stored.');
