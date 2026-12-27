// Reads and writes of the market tables. Takes the database as a parameter, so tests run it on an in-memory D1.
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { DrizzleD1Database } from 'drizzle-orm/d1';
import { marketDaily, marketListings, marketWatches } from '../../db/schema';
import type { Fx, Model } from '../market';
import type { ArchivedListing } from './listings';
import {
  archiveFromMeta,
  assembleRows,
  planArchiveWrites,
  type ArchiveMeta,
  type MarketArchive,
  type RowKind,
  type StoredRow,
} from './storage';
import { summarizeMarkets, type CountryPrices, type MarketSummary, type PricedRow } from './summary';

export type Db = DrizzleD1Database<Record<string, unknown>>;
export type DailyPrice = typeof marketDaily.$inferSelect;

/** The owner of every catalog watch's archive. */
export const MARKET_OWNER = '__market__';

const chunks = <T>(xs: T[], n: number) =>
  Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

async function runBatched(db: Db, statements: Parameters<Db['batch']>[0][number][]) {
  for (const batch of chunks(statements, 50))
    await db.batch(batch as [(typeof batch)[number], ...(typeof batch)[number][]]);
}

export async function readWatch(db: Db, owner: string, modelId: string): Promise<ArchiveMeta | undefined> {
  const row = await db
    .select({ data: marketWatches.data })
    .from(marketWatches)
    .where(and(eq(marketWatches.owner, owner), eq(marketWatches.modelId, modelId)))
    .get();
  return row ? (JSON.parse(row.data) as ArchiveMeta) : undefined;
}

async function listingRows(db: Db, owner: string, modelId: string, kinds: RowKind[]): Promise<StoredRow[]> {
  return db
    .select({ id: marketListings.id, kind: marketListings.kind, data: marketListings.data })
    .from(marketListings)
    .where(
      and(eq(marketListings.owner, owner), eq(marketListings.modelId, modelId), inArray(marketListings.kind, kinds)),
    );
}

function assemble(meta: ArchiveMeta, rows: StoredRow[]) {
  const of = (kind: RowKind) => rows.filter((r) => r.kind === kind);
  return {
    listings: assembleRows([...of('listing'), ...of('similar')], meta.live, meta.fetchedAt, meta.lastSeen),
    offers: assembleRows(of('offer'), meta.liveOffers, meta.fetchedAt, meta.lastSeen),
  };
}

/** What the watch page gets: this reference's listings and offers. Other models: see readSimilar. */
export async function readPageArchive(db: Db, owner: string, model: Model, meta: ArchiveMeta): Promise<MarketArchive> {
  const { listings, offers } = assemble(meta, await listingRows(db, owner, model.id, ['listing', 'offer']));
  return archiveFromMeta(meta, listings, offers);
}

/** Every stored listing and offer (for merging a new collection), with the rows as stored. */
export async function readFullArchive(db: Db, owner: string, model: Model, meta: ArchiveMeta) {
  const rows = await listingRows(db, owner, model.id, ['listing', 'similar', 'offer']);
  const { listings, offers } = assemble(meta, rows);
  return { archive: archiveFromMeta(meta, listings, offers), rows: new Map(rows.map((r) => [r.id, r])) };
}

/** Other-model listings stored for this watch ("Show similar listings"). */
export async function readSimilar(db: Db, owner: string, model: Model, meta: ArchiveMeta): Promise<ArchivedListing[]> {
  return assembleRows(await listingRows(db, owner, model.id, ['similar']), meta.live, meta.fetchedAt, meta.lastSeen);
}

/**
 * Writes a merged archive: changed listing rows first (D1 batches), the watch row after, so a reader never sees a
 * watch row that names listings not yet written. Catalog watches also get the market price of the collection's day.
 */
export async function writeArchive(
  db: Db,
  owner: string,
  model: Model,
  archive: MarketArchive,
  previousRows: Map<string, Pick<StoredRow, 'kind' | 'data'>>,
  fx: Fx | null,
): Promise<MarketArchive> {
  const writes = planArchiveWrites(owner, model, archive, previousRows, fx);
  await runBatched(db, [
    ...writes.upserts.map((row) => {
      const { id: _id, ...set } = row;
      return db.insert(marketListings).values(row).onConflictDoUpdate({ target: marketListings.id, set });
    }),
    ...chunks(writes.deletes, 50).map((ids) =>
      db.delete(marketListings).where(and(eq(marketListings.owner, owner), inArray(marketListings.id, ids))),
    ),
  ]);
  const watch = { owner, modelId: model.id, fetchedAt: archive.fetchedAt, data: JSON.stringify(writes.meta) };
  await db
    .insert(marketWatches)
    .values(watch)
    .onConflictDoUpdate({
      target: [marketWatches.owner, marketWatches.modelId],
      set: { fetchedAt: watch.fetchedAt, data: watch.data },
    });
  if (owner === MARKET_OWNER) await saveDailyPrice(db, model.id, writes.listings, fx, new Date(archive.fetchedAt));
  return { ...archive, listings: writes.listings, otherSimilar: writes.meta.otherSimilar };
}

const pricedRows = (modelId: string, listings: ArchivedListing[]): PricedRow[] =>
  listings.map((l) => ({
    modelId,
    price: l.price,
    currency: l.currency,
    status: l.status,
    match: l.match,
    sourceId: l.sourceId,
    country: l.country,
    observedAt: l.observedAt,
    listedAt: l.listedAt ?? null,
    title: l.title,
    image: l.image,
  }));

const saveCountryPrices = (db: Db, modelId: string, prices: CountryPrices = {}) =>
  db
    .update(marketWatches)
    .set({ countryPrices: JSON.stringify(prices) })
    .where(and(eq(marketWatches.owner, MARKET_OWNER), eq(marketWatches.modelId, modelId)));

/**
 * A catalog watch's market price on the day `at` (its collection time), from this reference's listings (any dial),
 * and its latest prices per country.
 */
export async function saveDailyPrice(db: Db, modelId: string, listings: ArchivedListing[], fx: Fx | null, at: Date) {
  const rows = pricedRows(modelId, listings);
  const year = summarizeMarkets(rows, fx, +at).get(modelId);
  await saveCountryPrices(db, modelId, year?.countryPrices);
  if (!year) return;
  const quarter = summarizeMarkets(rows, fx, +at, 90).get(modelId);
  const row = {
    modelId,
    day: at.toISOString().slice(0, 10),
    priceEur: year.priceEur,
    price90dEur: quarter?.priceEur ?? null,
    lowEur: year.lowEur,
    highEur: year.highEur,
    count: year.count,
    sold: year.sold,
    priced: year.priced,
  };
  const { modelId: _m, day: _d, ...set } = row;
  await db
    .insert(marketDaily)
    .values(row)
    .onConflictDoUpdate({ target: [marketDaily.modelId, marketDaily.day], set });
}

/** Works out the prices per country of up to `limit` watches collected before those were stored; recorded days stay. */
export async function fillCountryPrices(db: Db, limit: number, fx: () => Promise<Fx | null>): Promise<number> {
  const missing = await db
    .select({ modelId: marketWatches.modelId, data: marketWatches.data })
    .from(marketWatches)
    .where(and(eq(marketWatches.owner, MARKET_OWNER), isNull(marketWatches.countryPrices)))
    .limit(limit);
  if (!missing.length) return 0;
  const rates = await fx();
  for (const { modelId, data } of missing) {
    const meta = JSON.parse(data) as ArchiveMeta;
    const { listings } = assemble(meta, await listingRows(db, MARKET_OWNER, modelId, ['listing']));
    const year = summarizeMarkets(pricedRows(modelId, listings), rates, +new Date(meta.fetchedAt)).get(modelId);
    await saveCountryPrices(db, modelId, year?.countryPrices);
  }
  return missing.length;
}

export type LatestPrice = MarketSummary & { countryPrices: CountryPrices };

/** Every catalog watch's latest market price: card prices and search ranking. */
export async function latestPrices(db: Db): Promise<Map<string, LatestPrice>> {
  const rows = await db.all<MarketSummary & { modelId: string; countryPrices: string | null }>(sql`
    SELECT d.model_id AS modelId, d.priced, d.price_eur AS priceEur, d.count, w.country_prices AS countryPrices
    FROM market_daily d
    LEFT JOIN market_watches w ON w.owner = ${MARKET_OWNER} AND w.model_id = d.model_id
    WHERE d.day = (SELECT MAX(day) FROM market_daily WHERE model_id = d.model_id)`);
  return new Map(
    rows.map(({ modelId, countryPrices, ...s }) => [
      modelId,
      { ...s, countryPrices: JSON.parse(countryPrices ?? '{}') as CountryPrices },
    ]),
  );
}

/** One catalog watch's market price per collected day, oldest first. */
export async function dailyPrices(db: Db, modelId: string, since = '0000-01-01'): Promise<DailyPrice[]> {
  return db
    .select()
    .from(marketDaily)
    .where(and(eq(marketDaily.modelId, modelId), sql`${marketDaily.day} >= ${since}`))
    .orderBy(asc(marketDaily.day));
}

/** When each of an owner's watches was last collected (the scheduled refresh plan). */
export async function collectedWatches(db: Db, owner: string): Promise<{ modelId: string; fetchedAt: string }[]> {
  return db
    .select({ modelId: marketWatches.modelId, fetchedAt: marketWatches.fetchedAt })
    .from(marketWatches)
    .where(eq(marketWatches.owner, owner));
}
