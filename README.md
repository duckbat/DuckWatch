<div align="center">

<img src="public/logo-name.svg" width="180" alt="DuckWatch logo: a gold duck with the name around it">

# DuckWatch

Market prices for 40,757 watch references, gathered from classifieds, forums, shops and auction houses.

[Features](#features) · [How it works](#how-it-works) · [Quick start](#quick-start) · [Deploy](#deploy) · [Price data and API](PRICE-DATA.md)

</div>

![DuckWatch home page: search, recently viewed watches on canvas and the most tracked ones in picture frames](docs/home.webp)

## Features

- **Search**: 40,757 references from 224 brands, found by brand, model, reference or collectors' nickname (Hulk, Wimbledon), with filters for price, dial colour and material. Suggestions show photos and prices as you type.
- **Market price**: the median of asking and sold prices from more than 20 sources, or the lowest one for sale now, with outliers and cross-posts removed.
- **Store price**: what shops ask for a new watch, as a median or the lowest, kept apart from second-hand prices, with a list of the shops by region.
- **Price history**: a price chart that shows the change between any two dates, a zoomable graph of every listing, and a table of them to sort by any column and filter by price and location. Listings are kept after they disappear, and the market price is recorded for each day it is collected.
- **Variants**: prices for a whole reference or for a single dial, chosen from a list that shows the used and new price of each.
- **Regions and currencies**: prices by seller location, from Europe to Japan, converted with ECB exchange rates.
- **Favourites**: watches hang in picture frames; more than a row of them stack by brand and slide out when pointed at.
- **Movement**: a 3D calibre 3235 that comes apart as the home page scrolls, with [a page of its own](#the-movement).
- **Museum**: [movements and tourbillons](#the-museum) that run in 3D and come apart into every part.
- **No accounts**: favourites, region, currency and recently viewed watches stay in the visitor's browser.

![DuckWatch watch page: market price, store price and price history of a Rolex Datejust 41](docs/watch.webp)

### The museum

`/museum` shows every exhibit running: the calibres 3235, 4130, 7135 and 8900, and three tourbillons. Each can be
dragged to see it from other sides and swings back after five seconds. Press one to open a page of its own, where it comes
apart like the movement does.

![The museum page: three tourbillons side by side](docs/museum.webp)

### The movement

`/movement` shows the calibre 3235 whole, apart or with every part laid out.

- **Look closer**: drag to flip it, zoom in, or pick one of 77 kinds of part to see it alone and read what it does.
- **Watch it run**: it starts eight times slower than the real one. At real speed the hands show the visitor's local time; it also
  runs 60 or 600 times faster.
- **See how it works**: show the energy flow from barrel to balance, move it as on a wrist, or switch to night to see the dial glow.

It also works by touch and keyboard, and stands still at first for visitors who ask for less motion.

![The movement page: a calibre 3235 taken apart, with its bridges, wheels, winding crown and rotor in a row](docs/movement.webp)

## How it works

```mermaid
flowchart LR
  U[Browser] --> W[Cloudflare Worker<br/>vinext + API routes]
  C[Cron, every 5 min] --> W
  W -->|first visit or data older than 1 day| S[Collectors<br/>eBay, Nordic classifieds, forums, shops, auctions]
  S --> W
  W <--> D[(Cloudflare D1)]
```

- **Popular watches** (66 references) are refreshed once a day by the cron.
- **Every other watch** is fetched the first time someone opens it, stored, and refreshed at most once a day after that.

Sources, matching rules, storage layout and the full API: **[PRICE-DATA.md](PRICE-DATA.md)**.

## Tech stack

| Part | Built with |
| --- | --- |
| **App** | React 19, TypeScript, Tailwind CSS 4, [vinext](https://github.com/cloudflare/vinext) (Next.js app router on Vite) |
| **3D** | [three.js](https://threejs.org) with its own shaders; the model loads only when it comes near the screen |
| **Backend** | Cloudflare Workers, cron trigger, Zod-validated JSON API |
| **Data** | Cloudflare D1 (SQLite), Drizzle ORM, daily backup to R2 |
| **Photos** | Rolex's own for its current models, otherwise the catalog's, shrunk to WebP by Cloudflare Images; originals are used past the free 5,000 a month |
| **Quality** | Node tests, ESLint, Prettier, GitHub Actions (CI, deploy, backup) |

## Quick start

Needs Node.js 22.16 or newer.

```sh
npm ci
cp .env.example .dev.vars      # optional locally: eBay keys
npm run db:migrate:local
npm run dev                    # http://localhost:5173, and the Mac Wi-Fi address for a phone
```

<details>
<summary><b>All commands</b></summary>

| Command | Purpose |
| --- | --- |
| `npm test` | Collectors, matching, storage, refresh plan, request limits |
| `npm run lint`, `npm run lint:backend` | ESLint |
| `npm run typecheck`, `npm run typecheck:backend` | TypeScript |
| `npm run format` | Prettier |
| `npm run preview` | Production build on local Wrangler |
| `npm run db:generate` | Migration after a schema change |
| `npm run ebay:check` | Test eBay keys without printing them |
| `curl localhost:5173/cdn-cgi/handler/scheduled` | Run one cron step locally |

</details>

## Deploy

Needs the Cloudflare **Workers Paid** plan. The free plan allows 10 ms of CPU time per request, less than loading the catalog takes, and 50 outbound requests, while one price collection makes 50–90.

```sh
npx wrangler login
npx wrangler d1 create duckwatch            # put the id in wrangler.jsonc
npx wrangler d1 migrations apply DB --remote
npm run deploy
```

<details>
<summary><b>Secrets and CI/CD</b></summary>

```sh
# all optional
npx wrangler secret put EBAY_CLIENT_ID
npx wrangler secret put EBAY_CLIENT_SECRET
npx wrangler secret put REFRESH_TOKEN
```

- **Custom domain**: Worker → *Settings → Domains & Routes* in the Cloudflare dashboard.
- **CI** (`ci.yml`) runs on every push: backend lint, types, tests, audit, migrations, build and deploy dry run.
- **Deploy** (`deploy.yml`) runs after green CI on `main`. Enable it with the repository variable `DEPLOY_ENABLED=true` and the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
- **Backup** (`backup.yml`) exports D1 to R2 every day. Enable it with `BACKUP_ENABLED=true` after `npx wrangler r2 bucket create duckwatch-backups`.
- Every variable is listed in [`.env.example`](.env.example).
- **eBay**: a new production keyset stays disabled until eBay can reach `/api/ebay/account-deletion`. After the first deploy, set `EBAY_DELETION_ENDPOINT` and `EBAY_VERIFICATION_TOKEN` as secrets and register both on developer.ebay.com.

</details>

## Project layout

```
app/          UI entry, styles, error pages and API routes (app/api/**/route.ts)
components/   UI, one folder per feature with its styles.ts and animations.css; ui/ and state/ are shared
lib/          catalog, collectors (one file per source), market archive, server helpers
data/         the watch catalog, and which Rolex photos exist
db/           Drizzle schema and migrations
worker/       Worker entry: fetch + scheduled
assets/       brand emblems, not shown on the site for now
public/       logo, canvas, picture frames, paint, loader pictures, the 3D models
scripts/      catalog import and the eBay key check
tests/        Node tests with fixtures and an in-memory D1
ios/          native iPhone app (SwiftUI); see ios/README.md
```

## Status

DuckWatch is a personal project in active development. It builds and runs locally; the Cloudflare deployment and the CI/CD workflows have not run in production yet.

- Chrono24, Phillips and Facebook block automated access, so their prices are missing.
- eBay sold prices need eBay's approval.
- To suggest a marketplace, use the contact address under *Menu → Marketplace sources*.
- A native iPhone app lives in `ios/`. The website keeps its existing layout.

## Credits

Watch catalog: [Timepiecepedia](https://github.com/timepiecepedia/timepiecepedia-data) (CC0). Watch photos are hosted by their sources and credited in the app. DuckWatch is not affiliated with any watch brand; brand names and logos belong to their owners.
