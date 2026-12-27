# System Design and Scaling Plan

Written 2026-12-25 and checked against `main` at `4563d41`. Update it when the data model, hosting or caching changes.

## 1. What this system is

A read-heavy publication with one small writing team. Readers vastly outnumber writers, and content changes a few times a day at most. The design goal follows from that: **serve readers from cache, and keep the database for writing, admin and the few things that must be fresh.**

It does not need microservices, Kubernetes, Redis or read replicas. A modular monolith on Cloudflare Workers with one Postgres database is the right shape. Strength comes from fixing the limits below.

## 2. Current architecture

```mermaid
flowchart LR
  R[Reader] --> E[Cloudflare Worker<br/>cloudflare/worker.mjs]
  A[Admin] --> E
  E -->|edge Cache API: public pages, covers,<br/>images, search index, RSS, sitemap| R
  E --> N[Next.js 16 via OpenNext]
  N --> R2[(R2: ISR pages)]
  N --> D1[(D1: revalidation tags)]
  N --> DO[Durable Object: revalidation queue]
  N --> H[Hyperdrive] --> PG[(Supabase Postgres, Mumbai)]
  N --> C[Cloudinary: media]
  N --> P[PostHog: product analytics]
  CR[Cron 01:00 IST] --> E
  E -->|publish due pieces, back up| B[(R2: backups)]
```

### Already strong (keep these)

- ISR pages in R2 with on-demand revalidation, and edge copies of public pages (`cloudflare/edge-cache.mjs`), so an article read need not touch the database.
- CI runs lint, types, unit tests, a build and browser smoke tests against a disposable Postgres before any deploy.
- Bots and the editor's own browser are not recorded in analytics.
- Explicit `select` lists that keep large image columns out of list queries (`src/lib/pieces.ts`).
- One database client per request on Workers, pooled by Hyperdrive (`src/lib/prisma.ts`).
- Role and session checks on admin routes, with revocable sessions (`src/lib/auth.ts`).
- Idempotent scheduled publishing (`src/lib/scheduled-publication.ts`).

## 3. Limits, in the order they will hurt

| # | Limit | Evidence | What breaks |
|---|-------|----------|-------------|
| 1 | **Fixed 2026-12-25, not yet deployed.** `AnalyticsEvent` grew without bound | The only retention code was `cleanupSessions` in `src/lib/system/maintenance/session.ts`, reached through maintenance tools that do not run on Workers. Not urgent at current size: 766 events, 720 kB. | Database size, slow admin analytics, then #2 |
| 2 | **Events removed 2026-12-25, not yet deployed.** Nightly backup loads every table into memory | `src/lib/system/backup/database.ts`: `findMany()` per table, one `JSON.stringify`, `gzipSync`, 60 s transaction, 128 MB isolate | Backups start failing |
| 3 | Each article read writes to Postgres several times | `view-tracker.tsx` sends `view` plus four scroll events, and `attention-tracker.tsx` adds `attention` events. Each is an insert. PostHog already records `reading_progress`. | A full read costs at least 6 queries, so the free Hyperdrive quota (100,000 a day) is under 17,000 full reads |
| 4 | Workers free plan allows 10 ms CPU; pages used 8 to 300 ms | `docs/CLOUDFLARE_MIGRATION.md` | Readers see error 1102 if enforced |
| 5 | No migration history | `prisma/` holds only `schema.prisma` and `seed.ts`; scripts use `db push` | A schema change can drop data, with no rollback record |
| 6 | Rate limits are per isolate | `src/lib/rate-limit.ts` | Login, subscribe and analytics limits are much looser than configured |
| 7 | `/reference` searches with `ILIKE` across seven columns | `src/app/reference/page.tsx`. Edge copies absorb repeat requests for the same address. | New search terms still hit the database, and cost grows with the library |
| 8 | Some lists have no limit | search index, sitemap, `getSeriesList`, `getAuthorBySlug` | Fine for hundreds of pieces; page weight grows past about 1,000 |
| 9 | Fixed 2026-12-27: the year filter read only the 100 newest pieces; it now reads up to 5,000 | `getFilterFacets` in `src/lib/pieces.ts` | Older years vanish from the filter |
| 10 | No staging database | `npm run cf:preview` uses the database in `.env`, which may be live | Testing can change production data |


## 4. Target design

```mermaid
flowchart LR
  R[Reader] --> CDN[Edge cache] --> ISR[(R2 ISR)]
  R -->|beacon| Q[Ingest route] --> AE[(Analytics Engine or Queue)]
  AE -->|daily rollup by cron| ST[(PieceDailyStat)]
  A[Admin] --> APP[Next.js admin] --> PG[(Postgres)]
  ST --- PG
  PG -->|content only| BK[(R2 backups)]
  RL[Cloudflare rate limiting] --> APP
```

Rules that keep it that way:

1. A public page must be static or ISR. A new `force-dynamic` public route needs a written reason.
2. Every public list query has a `take`.
3. Raw events are short-lived; daily totals are kept.
4. Background work goes through cron or a queue, never an un-awaited promise (`runAfterResponse` is the minimum).
5. Schema changes ship as migrations.
6. Shared state lives in a store, not in a module variable.

## 5. Roadmap

### Phase 0: make production safe (do first)

1. Move to Workers Paid, then redeploy.
2. Finish step 4 of the Cloudflare migration: test login, editing, uploads, email and scheduled publishing live.
3. Done in code, needs a deploy: nightly cleanup keeps 400 days of events, and the backup leaves them out. 90 days would have deleted half the history and broken the all-time and six-month charts; shorten it only after daily totals exist (step 10).
4. Restore one backup into a scratch database to prove it works.
5. Create a separate staging database and point previews at it.

### Phase 1: make change safe

6. Baseline with `prisma migrate`, then use `migrate deploy` in CI.
7. Done on `main`: CI tests against its own Postgres.
8. Add error alerting (Cloudflare observability alerts or Sentry) and an uptime check on `/api/health`.

### Phase 2: cut database load

9. Stop writing scroll events to Postgres (PostHog has them), or send all events to Analytics Engine.
10. Add `PieceDailyStat(pieceId, date, views, reads)` and point admin analytics at it.
11. Use Cloudflare rate limiting for login, subscribe and analytics.
12. Add `pg_trgm` indexes for `/reference` search.
13. Done 2026-12-27: the year filter reads all pieces (up to 5,000).

### Phase 3: only when the numbers say so

| Trigger | Change |
|---------|--------|
| Search index over about 500 KB | Move search to Postgres full-text or trigram, server side |
| More than about 1,000 pieces | Paginate author and series pages, split the sitemap |
| Newsletter over a few hundred recipients | Send through a queue with an email provider that handles bounces |
| Several editors at once | Add version checks on save to stop overwrites |
| Admin keeps growing | Split `src/lib` into domain folders (`content`, `reference`, `analytics`, `seo`, `ops`) and drop unused admin modules |

## 6. Numbers to watch

| Metric | Act when |
|--------|----------|
| Hyperdrive queries per day | above 60,000 |
| Database size | above 60% of the plan |
| Worker error rate | above 0.5% |
| Page LCP on mobile | above 2.5 s |
| Backup duration and size | duration above 30 s, or size doubling in a month |

## 7. Scope of this review

The knowledge graph covers the code. This review read the deployment config, data model, public read and write paths, auth entry points, cron, backup and retention. It did not audit the admin screens line by line, and it did not load test anything. Capacity figures are estimates from query counts and the quotas recorded in the repo.
