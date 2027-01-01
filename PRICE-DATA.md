# Price data and API

How DuckWatch finds watch prices, when it refreshes them, how they are stored and which endpoints expose them.

## How prices are fetched

```
                 ┌──────────── cron, every 5 min (wrangler.jsonc) ────────────┐
                 │ runScheduledRefresh → planRefresh: most overdue popular     │
                 │ watch older than 24 h (66 references, lib/market-archive/   │
                 │ refresh-plan.ts). Each popular watch ≈ once a day.          │
                 └──────────────────────────────┬──────────────────────────────┘
                                                ▼
user opens a watch ─► GET /api/market/live ─► watchMarket() ─► collectors (50–90 requests, in parallel)
                                                │                     │
                                                ▼                     ▼
                         D1 market_watches / market_listings / market_daily ◄── merge with stored archive
```

| Situation | What happens |
| --- | --- |
| Popular watch (curated list in `refresh-plan.ts`) | Collected by the cron once a day, with eBay, whether or not anyone opens it. |
| Niche watch opened for the first time | Collected immediately (the page waits ~5–10 s) and saved. |
| Niche watch opened again, data < 24 h old | Served from D1, no collection. |
| Niche watch opened again, data ≥ 24 h old | Stored data is shown at once; a new collection runs in the background and the page fetches again ~15 s later. |
| A source failed temporarily | That archive is retried after 2 minutes instead of 24 h. Bot walls (401/403/429) count as "blocked" and do not shorten the cache. Listings of a source that did not answer keep their state for up to 14 days instead of being marked as gone. |
| `POST /api/market/refresh?modelId=` (needs `REFRESH_TOKEN`) | Collects now, unless the data is less than 2 minutes old. |

Niche watches are never refreshed in the background, so the scheduled work stays bounded no matter how many watches people open. The constants are `FRESH_MS` / `PARTIAL_CACHE_MS` / `MIN_REFRESH_MS` in `lib/market-archive/watch-market.ts` and `REFRESH_AFTER_MS` in `refresh-plan.ts`.

A D1 lock (`market-lock:*`) makes sure only one collection per watch runs at a time, across all Worker isolates.

## Storage

Schema: `db/schema.ts`, migrations: `db/migrations/`. Market data has its own tables; `records` keeps small internal rows.

| Table | Key | One row per | Contents |
| --- | --- | --- | --- |
| `market_watches` | `(owner, model_id)` | collected watch | `fetched_at`, JSON `data` (source statuses, forum threads, which listings were live in the last collection) and `country_prices`: last year's prices in EUR per seller country, cross-posts once. Cards take the median of the visitor's regions from it. The cron fills it in for watches collected before it existed (10 per run). |
| `market_listings` | `id` = `ml:` / `mo:` `<owner>:<modelId>:<url>` | listing or shop offer ever seen | Columns for SQL (`kind`, `source_id`, `price`, `currency`, `price_eur`, `status`, `match`, `country`, `listed_at`, `first_seen_at`, `last_seen_at`, `observed_at`, `archived`) plus the full listing in `data`. `kind`: `listing` (this reference, any dial), `similar` (another model), `offer` (new-watch shop price with daily history). |
| `market_daily` | `(model_id, day)` | catalog watch per collected day | `price_eur` (1-year median, all dials, outliers excluded: the card price when no region is chosen), `price_90d_eur`, `low_eur`, `high_eur`, `count`, `sold`, `priced`. The latest collection of a day wins. |
| `records` | `id` | record | `owner` + `kind` + JSON `payload`, indexed on `(owner, kind)`. |

| `records` owner | Kinds | Contents |
| --- | --- | --- |
| `__market__` | `ebay-usage`, `refresh-failure`, `fx`, `market-lock` | Counters, failed scheduled refreshes, exchange rates, collection locks. |
| `__feed__` | `feed:*`, `feed-check*` | Forum RSS threads archived as they are read (feeds only show the newest 20–100 threads). |
| `ip:<address>`, `everyone` | `rate-limit` | Per-minute request counters, deleted by the next scheduled run. |

Catalog watches are stored under the owner `__market__`.

Nothing observed is deleted: a listing that disappears is kept as archived ("last observed", never assumed sold), a price change keeps the earlier prices in `priceChanges` (also plotted in the price history chart), and shop offers keep up to ten years of daily prices. While a listing is live, its `last_seen_at` / `observed_at` columns are null and the watch row holds them, so an unchanged listing is not rewritten on every collection. Row planning: `lib/market-archive/storage.ts`; queries: `lib/market-archive/tables.ts`.

`market_daily` starts on the day a watch is first collected with this schema (or moved, see below): past days cannot be reconstructed. Example queries:

```sql
-- Recorded market price of a watch over the last year
SELECT day, price_eur, price_90d_eur, count FROM market_daily
WHERE model_id = 'ref-b796f40e88a10f45effc' AND day >= date('now', '-1 year') ORDER BY day;

-- Listings of a watch that were on sale during 2025
SELECT source_id, price, currency, first_seen_at, last_seen_at FROM market_listings
WHERE model_id = 'ref-b796f40e88a10f45effc' AND kind = 'listing'
  AND first_seen_at < '2026-01-01' AND (archived = 0 OR last_seen_at >= '2025-01-01');
```

**Moving older data.** Before Dec 2026 market archives lived in `records` (kinds `market-history`, `market-listing`, `market-similar`, `market-offer`, `market-summary`). `lib/market-archive/legacy.ts` moves a watch into the new tables the first time it is read, and the cron moves up to 5 per run. Delete `legacy.ts` once `SELECT COUNT(*) FROM records WHERE kind = 'market-history'` returns 0.

## Sources

One file per source under `lib/collectors/services/`; each returns listings plus a source status and never throws (one broken site never hides the others).

| Source | File | Access | Notes |
| --- | --- | --- | --- |
| Tori.fi, FINN.no, Blocket, DBA | `recommerce.ts` | Public search pages (structured data) | Shared platform. Item pages give the last-edited date. |
| eBay (listings, new-watch offers) | `ebay.ts` | Browse API, app keys | eBay US, GB, DE, AU, CA + `EBAY_MARKETPLACE` for listings, up to 400 results per site; US, DE, FR, IT, HK, SG for new offers. Seller's own currency kept. |
| eBay sold prices | `ebay.ts` | Marketplace Insights API | Only once eBay approves the app. Until then the source list links to eBay's own sold-items search. |
| WatchRecon | `watchrecon.ts` | Public search | Index of ~15 forums' sale sections (mostly r/Watchexchange). |
| r/Watchexchange | `reddit.ts` | Reddit API (optional keys) | Public RSS is closed; without keys posts arrive via WatchRecon. |
| WatchUSeek, Omega Forums, Relojes Especiales, ForumAMontres, Uhrforum, KMZiZ, Kellofoorumi, Klocksnack, Tidssonen | `forums.ts`, `lib/market-archive/forum-feeds.ts` | Public RSS | Read at most every 30 minutes, archived. Only an amount the seller states as the asking price counts: shipping, service, retail and trade amounts, and threads with several prices, give none. Feeds often cut a post off before its price. Kellofoorumi lets anyone open its threads, so up to 5 matching ones are read per collection and only the price, date and country are stored; the other forums' threads are shown as links without a price. Threads without activity for 60 days are kept as past prices, not as watches for sale. |
| Kellotux | `kellotux.ts` | Public API | Used listings; seller-reported sold prices labelled as such. |
| Huuto.net | `huuto.ts` | Official public API | Closed items with a public purchase marker only. |
| Laatukellot | `shops/laatukellot.ts` | Public shop search (JSON, one request) | First 24 results: new watches are shop offers, pre-owned ones used listings. Kelloklassikot sells the same stock (same company), so it is not read separately. |
| Keskisen Kello | `shops/keskisenkello.ts` | Public search endpoint | New-watch shop offers (kept apart from used prices). |
| Commit Ginza (Japan) | `shops/commitginza.ts` | Public shop search (JSON, one request) | Watches in stock, in yen including Japanese sales tax. Unworn watches are shop offers, the rest used listings. |
| 28 Watches (Hong Kong) | `shops/watches28.ts` | Public search page (embedded JSON, one request) | First 12 results, only watches in stock at a branch: its "-New" entries are a price list and are left out. The shop calls its online prices indicative. |
| Auctionet, Antiquorum, Christie's, Phillips | `auctions/` | Public result pages / APIs | Only realised sale prices. Phillips answers 403 since Nov 2026 and is shown as blocked. |
| Chrono24 | `chrono24.ts` | none | Bot wall: linked only. |

Marketplaces that cannot be collected (Bukowskis, Kaplans, Cheffins, Bonhams, Chrono24) are kept with the reason in `unconnectedSources` in `lib/market.ts`. The website does not list them.

Forums that cannot be read (Dec 2026): Rolex Forums, TimeZone, TZ-UK, R-L-X, WatchProSite and WatchPatrol answer with a bot check or 403; Horlogeforum.nl disallows its feeds in robots.txt. The Watch Site and WatchFreeks have open feeds, but none of their threads matched a catalog watch.

All fetches go to fixed provider URLs (`core/http.ts`): no redirects, 15 s timeout, 3 MB response cap, 30-minute per-isolate backoff after 403/429. User-supplied URLs are never fetched by the server.

### eBay budget

eBay's free tier allows ~5,000 Browse calls a day. Calls are counted per UTC day in D1 (`ebay-usage:<date>`). A refresh uses 14 calls, plus one for each listing site with more than 200 results (19 at most; 22 with Marketplace Insights). The daily popular round (66 × 19 ≈ 1,250 calls at most) must stay within the background share; defaults are 3,000 background / 4,800 total (`EBAY_BACKGROUND_CALLS`, `EBAY_DAILY_CALLS`). When a limit is reached, the last eBay listings are kept and the source list says so.

### eBay keys

1. Create an app at developer.ebay.com and a **Production** keyset.
2. eBay keeps the keyset disabled until Marketplace Account Deletion is answered. Deploy first, set `EBAY_DELETION_ENDPOINT` (the exact public URL of `/api/ebay/account-deletion`) and `EBAY_VERIFICATION_TOKEN` (32–80 chars), enter both on eBay and press *Send Test Notification*. DuckWatch stores no eBay user data, so the endpoint only acknowledges.
3. Set `EBAY_CLIENT_ID` / `EBAY_CLIENT_SECRET`. `npm run ebay:check` tests the keys in `.dev.vars` without printing them.

## Matching and the market price

- **Exact**: the listing names the complete catalog reference (`126200-0001`).
- **Same reference**: names the base reference (`126200`) and no conflicting dial colour/style. Labelled "dial not stated". Most Rolex/Tudor listings are this kind.
- **Similar**: same model line only. Shown on request, never priced.
- Wanted ads, parts and bracelet sales are dropped; titles that only describe the bracelet are kept.
- Market price = median of asking and sold prices in the chosen currency, region and period. Cross-posts within 21 days count once: the same title and price, or the same eBay photo (sellers list one watch on several eBay sites at different prices; the cheapest counts); far-off prices are removed by median absolute deviation (≥5 prices).
- Lowest price = the cheapest of those same prices that is still for sale, or the cheapest of all when none is.
- Other currencies are converted with ECB reference rates (`lib/fx.ts`, Frankfurter as fallback).

Matching lives in `lib/collectors/matching/`, statistics in `lib/metrics.ts`.

## API

There are no accounts: every endpoint the site uses is public and read-only.

| Endpoint | Access | Purpose |
| --- | --- | --- |
| `GET /api/catalog?q=&brand=&family=&size=&dial=&material=&min=&max=&page=&limit=&group=&counts=&currency=&regions=` | public | Catalog search (24 per page), ranked by market data. `regions` (such as `EU,US`, also country codes) prices the watches by those sellers only; every catalog request with prices takes it. `q` also finds collectors' nicknames such as Hulk (`lib/nicknames.ts`). `min`/`max` are in `currency` and leave out watches without a price; `filters` in the answer lists the dial colours and materials to choose from. `brand`, `family`, `size`, `dial` and `material` take several values with `\|` between them; sizes are `under-34`, `34-36`, `37-39`, `40-42`, `43-45` and `over-45` (mm). `counts=1` adds `facets`: every value each filter can still take, with its number of results, and how many results have a price. |
| `GET /api/catalog?ids=a,b` · `?variants=<id>` · `?popular=1&limit=&offset=` · `?facets=brands` · `?facets=models&brand=` | public | Cards by id, dial variants, most tracked, brand list, a brand's model lines. |
| `GET /api/fx` | public | ECB rates. |
| `GET /api/photo?url=` | public | Same-origin copy of a catalog photo (only the catalog's own photo addresses). |
| `GET /api/market/history?modelId=&since=YYYY-MM-DD` | public | Recorded market price per day of a catalog watch (`market_daily`), oldest first. |
| `GET /api/market/live?modelId=&similar=0\|1` | public | Stored archive for a watch; collects when missing or stale (see above). At most 4 collections per visitor and 20 in total per minute (429 with `Retry-After`). |
| `POST /api/market/refresh[?modelId=]` | `Authorization: Bearer $REFRESH_TOKEN` | Collect one catalog watch now, or run one step of the popular plan. Disabled when `REFRESH_TOKEN` is unset. |
| `GET /api/market/refresh?modelId=` | bearer token | Stored archive of a catalog watch, without collecting. |
| `GET/POST /api/ebay/account-deletion` | eBay | Marketplace Account Deletion challenge and notifications. |

Every visitor can make 600 requests per minute (`API_LIMITER` in `wrangler.jsonc`, 429 above that). IPv6 addresses are counted per /64 network.

Request bodies are read with a byte counter (`lib/server/request.ts`), so a wrong `Content-Length` cannot bypass the size limits.

## Changes made to the fetch flow (Dec 2026)

- The cron used to refresh 45 popular Rolex references every 6 h **and every watch anyone had ever opened** every 6 h. With one watch per 5-minute run it could not keep up once more than ~25 niche watches had been viewed. Now: 66 popular references across brands once a day; niche watches only when someone opens them.
- Watch pages used to recollect after 20 minutes (and on every view after that, in the background). Stored data is now considered fresh for 24 h.
- The per-minute limit documented for `/api/market/live` was not implemented; it now applies to requests that start a collection.
- `scripts/seed-popular.mjs` was removed: its references are part of the daily popular list.
- Market data moved from JSON rows in `records` to `market_watches`, `market_listings` (SQL columns) and `market_daily` (a price snapshot per watch per day). Card prices are read from `market_daily`, or from `market_watches.country_prices` when the visitor chose regions. Shop price history grew from 400 days to ten years.

## Possible next improvements (not done)

- **First open of a niche watch waits for 50–90 source requests.** It could return immediately and let the page poll, as background refreshes already do.
- **Blocked sources are retried on every collection.** Their blocked state is only remembered per isolate for 30 minutes; storing it in D1 for a day would save requests and time.
- **The popular list is curated by hand.** It could be derived from the most opened or most tracked watches.
- **Subrequest limits.** One collection makes 50–90 outbound requests (66 without the forums for a Rolex 126334, Dec 2026; the forums add 12 feeds, at most every 30 minutes, and up to 5 threads). Workers Free allows 50 per invocation, so popular watches need the paid plan, and more sources would need splitting across invocations (for example with Queues).
