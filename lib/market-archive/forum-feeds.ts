import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '../../db';
import { records } from '../../db/schema';
import {
  CollectorError,
  failureStatus,
  forumItemsToOpen,
  parseForumPost,
  parseForumRss,
  safeFetch,
  type ForumFeed,
  type ForumItem,
} from '../collectors';
import type { Model } from '../market';

const OWNER = '__feed__';
const headers = (accept: string) => ({ 'User-Agent': 'DuckWatch/1.0 (watch price tracker)', Accept: accept });
/** Threads opened per forum and collection. */
const MAX_OPENED = 5;

type FeedError = { message: string; status: 'blocked' | 'error' };
const feedError = (e: unknown, feed: ForumFeed): FeedError => ({
  message: e instanceof Error ? e.message : `${feed.name} feed unavailable`,
  status: failureStatus(e),
});

/** Reads the forum's sale sections into the archive: each RSS feed only shows the newest 20-100 threads. */
async function readFeed(feed: ForumFeed) {
  const db = getDb();
  for (const { url, dealer } of feed.sections) {
    const items = parseForumRss(await safeFetch(url, { headers: headers('application/rss+xml') }), feed.host);
    // Merged, so what an opened thread added is kept; unchanged threads are not rewritten.
    const merged = sql`json_patch(${records.payload}, excluded.payload)`;
    const [first, ...rest] = items.map((it) =>
      db
        .insert(records)
        .values({
          id: `${feed.prefix}:${it.id}`,
          owner: OWNER,
          kind: `feed:${feed.id}`,
          payload: JSON.stringify(dealer ? { ...it, dealer } : it),
        })
        .onConflictDoUpdate({
          target: records.id,
          set: { payload: merged },
          setWhere: sql`${merged} != ${records.payload}`,
        }),
    );
    if (first) await db.batch([first, ...rest]);
  }
}

/** Opens this watch's threads whose price the feed cuts off, and archives the price they state. */
async function openThreads(feed: ForumFeed, model: Model, items: ForumItem[]) {
  for (const it of forumItemsToOpen(items, model, feed.currency).slice(0, MAX_OPENED)) {
    let post: ForumItem['post'];
    try {
      post = parseForumPost(await safeFetch(it.url, { headers: headers('text/html') }), it, feed.currency);
    } catch (e) {
      // A deleted thread is not asked for again; anything else ends this round.
      if (!(e instanceof CollectorError && e.code === 'upstream_error')) throw e;
      post = { ...it.post, date: it.date };
    }
    it.post = post;
    await getDb()
      .update(records)
      .set({ payload: sql`json_set(${records.payload}, '$.post', json(${JSON.stringify(post)}))` })
      .where(eq(records.id, `${feed.prefix}:${it.id}`));
  }
}

/** The forum's archived sale threads that mention this watch's brand, after reading what is new. */
export async function forumArchive(feed: ForumFeed, model: Model) {
  const db = getDb();
  // One fetch per feed per 30 minutes across all page views (forums set crawl delays of 5-60 s).
  const lock = await db
    .insert(records)
    .values({
      id: `${feed.prefix}-check:${Math.floor(Date.now() / 1_800_000)}`,
      owner: OWNER,
      kind: `feed-check:${feed.id}`,
      payload: '{}',
    })
    .onConflictDoNothing()
    .returning();
  let error: FeedError | undefined;
  if (lock.length) {
    await db
      .delete(records)
      .where(
        and(eq(records.owner, OWNER), eq(records.kind, `feed-check:${feed.id}`), sql`${records.id} != ${lock[0].id}`),
      );
    await readFeed(feed).catch((e) => (error = feedError(e, feed)));
  }
  // Only the last year of threads is matched: older ones already live in each watch's own archive. The archive grows
  // with every read, so the database picks the brand by its longest word ("Coultre": sellers write "Le Coultre" too).
  const since = new Date(Date.now() - 365 * 86_400_000).toISOString().slice(0, 10);
  const word = (model.brand.match(/[A-Z]?[a-z]+|[A-Z0-9]+/g) || ['']).reduce((a, b) => (b.length > a.length ? b : a));
  const rows = await db
    .select({ payload: records.payload })
    .from(records)
    .where(
      and(
        eq(records.owner, OWNER),
        eq(records.kind, `feed:${feed.id}`),
        sql`json_extract(${records.payload}, '$.date') >= ${since}`,
        sql`json_extract(${records.payload}, '$.title') || json_extract(${records.payload}, '$.text') LIKE ${`%${word}%`}`,
      ),
    );
  const items = rows.map((r) => JSON.parse(r.payload) as ForumItem);
  if (feed.opensThreads && !error) await openThreads(feed, model, items).catch((e) => (error = feedError(e, feed)));
  return { items, error };
}
