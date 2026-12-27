import assert from 'node:assert/strict';
import { cheapest, computeMetrics, dedupeCrossPosts, median, withoutOutliers } from '../lib/metrics.ts';
const now = Date.parse('2026-11-08T12:00:00Z');
assert.equal(median([3, 1, 2]), 2);
assert.equal(median([]), null);
const p = (date, price, extra = {}) => ({ date, price, ...extra });
const m = computeMetrics(
  [
    p('2026-01-05', 10000),
    p('2026-10-05', 9000, { active: true, listedAt: '2026-10-09' }),
    p('2026-10-12', 9500, { listedAt: '2026-10-12' }), // No longer for sale: its age does not count.
  ],
  { now },
);
assert.equal(m.medianDaysListed, 30);
assert.equal(m.change1y, null); // one early-year price is not a trend
const trend = computeMetrics(
  [
    p('2025-11-20', 10000),
    p('2025-12-10', 10200),
    p('2026-01-15', 9900),
    p('2026-09-01', 9000),
    p('2026-10-01', 9100),
    p('2026-11-01', 8900),
  ],
  { now },
);
assert.equal(Math.round(trend.change1y * 1000), -100);
const empty = computeMetrics([], { now });
assert.equal(empty.change1y, null);
assert.equal(empty.medianDaysListed, null);
console.log('Metric checks passed: 1-year change and days listed.');

const prices = [8800, 9000, 9100, 9200, 9300, 500, 45000];
const { kept, dropped } = withoutOutliers(prices, (x) => x);
assert.deepEqual(
  dropped.sort((a, b) => a - b),
  [500, 45000],
);
assert.equal(kept.length, 5);
assert.equal(withoutOutliers([500, 9000, 9100], (x) => x).dropped.length, 0); // too few prices to judge
assert.equal(withoutOutliers([9000, 9000, 9000, 9000, 9000, 9400], (x) => x).dropped.length, 0); // identical prices do not reject a close one
const posts = dedupeCrossPosts([
  { title: '[WTS] Rolex Datejust 36 126200 Blue Jubilee', price: 8500, date: '2026-11-01' },
  { title: 'FS: Rolex Datejust 36 126200 Blue Jubilee', price: 8500, date: '2026-11-03' },
  { title: '[WTS] Rolex Datejust 36 126200 Blue Jubilee', price: 8500, date: '2026-06-01' },
  { title: '[WTS] Rolex Datejust 36 126200 Silver Oyster', price: 8500, date: '2026-11-02' },
]);
assert.equal(posts.length, 3); // Reddit + forum cross-post counted once; a re-post months later and a different variant are kept
assert.equal(
  posts.find((x) => x.date === '2026-11-01'),
  undefined,
);
const ebay = (title, photo, price, date) => ({
  title,
  price,
  date,
  status: 'asking',
  image: `https://i.ebayimg.com/images/g/${photo}/s-l225.jpg`,
});
const onEbay = dedupeCrossPosts([
  ebay('Rolex Datejust 36 126200 Silver Dial Steel Watch', 'aaa', 9300, '2026-11-03'),
  ebay('Rolex Datejust 36 126200 Silver Dial Steel Watch', 'aaa', 8900, '2026-11-03'),
  ebay('Rolex Datejust 36 126200 Silber Zifferblatt Uhr', 'aaa', 9100, '2026-11-03'),
  ebay('Rolex Datejust 36 126200 Silver Dial Steel Watch', 'bbb', 9500, '2026-11-03'),
  ebay('Rolex Datejust 36 126200 Silver Dial Steel Watch', 'aaa', 9900, '2026-06-01'),
]);
// One watch on three eBay sites counts once, at its lowest price; another photo or a listing months ago is its own.
assert.deepEqual(
  onEbay.map((x) => x.price),
  [8900, 9500, 9900],
);
const auctionLots = [1, 2].map(() => ({
  title: 'Rolex Datejust Ref. 126200 reported result',
  price: 8500,
  date: '2026-11-03',
  status: 'confirmed-sale',
}));
assert.equal(dedupeCrossPosts(auctionLots).length, 2); // Equal prices and titles do not establish that two auction lots are one watch.
const listed = [
  { price: 7000, status: 'asking', archived: true },
  { price: 7500, status: 'confirmed-sale' },
  { price: 8200, status: 'asking' },
  { price: 8000, status: 'asking', archived: false },
];
assert.deepEqual(cheapest(listed), { lowest: listed[3], forSale: true }); // Cheaper ones are gone or sold.
assert.deepEqual(cheapest(listed.slice(0, 2)), { lowest: listed[0], forSale: false });
assert.deepEqual(cheapest([]), { lowest: null, forSale: false });
console.log('Outlier, cross-post and lowest-price checks passed.');
