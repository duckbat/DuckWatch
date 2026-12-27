// Market metrics, computed only from observed prices for one exact reference.
// Every metric returns null when there is not enough data, rather than guessing.

export type MetricPrice = {
  date: string; // listing or observation date (YYYY-MM-DD)
  price: number;
  active?: boolean; // currently for sale
  listedAt?: string;
};

const DAY = 86_400_000;
export function median(xs: number[]) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b),
    m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
/**
 * Drops prices far from the pack: deposits, "partial trade" figures, parts sold under the reference,
 * mistyped prices. Uses the median absolute deviation, which a few bad prices cannot drag along.
 * Needs at least 5 prices; with fewer there is no reliable "pack" to compare against.
 */
export function withoutOutliers<T>(items: T[], price: (x: T) => number, k = 4): { kept: T[]; dropped: T[] } {
  if (items.length < 5) return { kept: items, dropped: [] };
  const m = median(items.map(price))!;
  // Floor the spread at 5% of the median so a run of identical prices does not reject every other value.
  const mad = Math.max(median(items.map((x) => Math.abs(price(x) - m)))!, m * 0.05);
  const kept: T[] = [],
    dropped: T[] = [];
  for (const x of items)
    (Math.abs(price(x) - m) / (1.4826 * mad) > k || price(x) < m * 0.4 || price(x) > m * 2.5 ? dropped : kept).push(x);
  return { kept, dropped };
}

/** The lowest price among those for sale now, or among all of them when none is. */
export function cheapest<T extends { price: number; status: string; archived?: boolean }>(listings: T[]) {
  const now = listings.filter((l) => l.status === 'asking' && !l.archived);
  const lowest = [...(now.length ? now : listings)].sort((a, b) => a.price - b.price)[0] as T | undefined;
  return { lowest: lowest ?? null, forSale: now.length > 0 };
}

type Post = { title?: string; price: number; date: string; status?: string; image?: string | null };

/**
 * eBay names every uploaded photo, so listings with the same name show the same watch. Sellers list one watch on
 * several eBay sites, each with its own price and a translated title.
 */
const ebayPhoto = (image?: string | null) => image?.match(/\bebayimg\.com\/.*\bg\/([^/]+)\//)?.[1];

/**
 * The same watch cross-posted (Reddit + forum + classifieds) or re-posted is one observation, not several. The newest
 * post counts, or the cheapest of posts from the same day.
 */
export function dedupeCrossPosts<T extends Post>(items: T[], windowDays = 21): T[] {
  const key = (t = '') =>
    t
      .toLowerCase()
      .replace(/\[[^\]]*\]/g, '')
      .replace(/^\W*(?:wts|wtt|fs|fsot|for sale|myydään|selges|säljes|sælges|verkaufe)\b\W*/, '')
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 48);
  const out: T[] = [];
  // Only listings with the same title can be the same watch; comparing every pair froze pages with many listings.
  const kept = new Map<string, T[]>();
  /** Also of posts left out by their title: their copies are left out too. */
  const photos = new Map<string, T[]>();
  const near = (x: T, y: T) => Math.abs(+new Date(y.date) - +new Date(x.date)) <= windowDays * DAY;
  for (const x of [...items].sort((a, b) => b.date.localeCompare(a.date) || a.price - b.price)) {
    const photo = x.status !== 'confirmed-sale' && ebayPhoto(x.image);
    const samePhoto = photo ? photos.get(photo) : undefined;
    if (samePhoto?.some((y) => near(x, y))) continue;
    if (photo) photos.set(photo, [...(samePhoto || []), x]);
    const k = key(x.title);
    // Separate auction lots can have the same model, amount and date; their URLs were already deduplicated upstream.
    const comparable = x.status !== 'confirmed-sale' && k.length >= 12;
    const same = comparable ? kept.get(k) : undefined;
    if (same?.some((y) => Math.abs(y.price - x.price) <= x.price * 0.02 && near(x, y))) continue;
    if (same) same.push(x);
    else if (comparable) kept.set(k, [x]);
    out.push(x);
  }
  return out;
}

export type Metrics = { change1y: number | null; medianDaysListed: number | null };

export function computeMetrics(all: MetricPrice[], { now = Date.now() } = {}): Metrics {
  const yearAgo = new Date(now - 365 * DAY).toISOString().slice(0, 10);
  const year = all.filter((p) => p.date >= yearAgo);
  // 1-year change: median of the first quarter of the year vs the latest quarter, each with at least 3 prices.
  // Comparing single first/last weeks swung with whichever one listing happened to be posted that week.
  const quarterAgo = new Date(now - 90 * DAY).toISOString().slice(0, 10),
    firstQuarterEnd = new Date(now - 275 * DAY).toISOString().slice(0, 10);
  const early = year.filter((p) => p.date < firstQuarterEnd).map((p) => p.price),
    late = year.filter((p) => p.date >= quarterAgo).map((p) => p.price);
  const change1y = early.length >= 3 && late.length >= 3 ? median(late)! / median(early)! - 1 : null;
  const today = new Date(now).toISOString().slice(0, 10);
  const ages = all
    .filter((p) => p.active && p.listedAt && p.listedAt <= today)
    .map((p) => Math.round((now - +new Date(p.listedAt + 'T12:00:00Z')) / DAY));
  return { change1y, medianDaysListed: median(ages) };
}
