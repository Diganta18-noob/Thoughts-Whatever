# Cloudflare Workers migration

Goal: move hosting from Vercel to Cloudflare Workers through `@opennextjs/cloudflare`. `www.thoughtswhatever.in` has been served by Cloudflare since 2026-12-23. Vercel had paused the old deployment, so the domain moved before the admin was tested. Work happens on the `cloudflare-migration` branch.

## Status

- [x] 1. Upgrade to Next.js 16 and React 19 (OpenNext no longer supports Next 14)
- [x] 2. Run on the Workers runtime locally
- [x] 3. Run `npm run cf:setup`, then deploy to `workers.dev` (2026-12-23)
- [ ] 4. Test on the live site: admin login, editing, uploads, email, scheduled publishing
- [x] 5a. Nightly database backup (`/api/cron/backup`), and a restore that covers all content
- [ ] 5b. Replace the maintenance tools, which need a local disk
- [x] 6. Replace the Vercel deploy job in `.github/workflows/ci-cd.yml` (2026-12-24, not yet run: needs the secrets below)
- [x] 7. Switch the domain (2026-12-23)
- [ ] 8. Retire Vercel, then delete the two `_vercel` TXT records

## Commands

- `npm run cf:build`: build the Worker, then strip private values from it
- `npm run cf:preview`: build and run it locally. **Uses the database in `.env`, which may be the live one.**
- `npm run cf:deploy`: build and deploy

## Setup

The account owner runs `npm run cf:setup` once. It logs in, creates everything below, writes the ids to `wrangler.jsonc`, and uploads the private values from `.env` as Worker secrets. It prints no credentials, does not deploy, and can be run again safely.

| Resource | Name |
| :--- | :--- |
| Page store (KV) | `thoughts-whatever-next-cache` |
| Database connection (Hyperdrive) | `thoughts-whatever-db` |

- The page store holds rendered pages, which can be deleted at any time, and the backups, whose names start with `backups/`. Never empty or delete the whole store. The site's only database is the Supabase one in `.env`. R2 is not used for pages because it needs a payment card on the account.
- Edits are recorded in a Durable Object that is part of the Worker (`DOShardedTagCache`), so there is nothing to create for it.
- KV allows 1,000 writes a day on the free plan. A deploy uses about 100, and each page rebuilt after an edit uses one.
- On Cloudflare, backups go to that store, not to R2. Nightly ones are kept for 30 days. The `R2_` values in `.env` are used only when the site runs somewhere else.
- Hyperdrive uses `DIRECT_URL`, a session connection. `DATABASE_URL` goes through Supabase's transaction pooler, which must not sit behind a second pooler.
- Hyperdrive caching is off. With it on, the admin would show stale data after an edit.
- The free plan allows 100,000 Hyperdrive queries a day. On 2026-12-23 crawlers following archive filter links used 82% of it. `robots.txt` now blocks filtered archive URLs, and `src/lib/archive-facets.ts` keeps the filter menu in the page cache for up to an hour. Admin edits clear it at once.
- `CRON_SECRET` is generated and added to `.env` if missing. Scheduled publishing and `/api/revalidate` refuse every request without it.
- `NEXT_PUBLIC_` values are read at build time and are not secrets.

The free plan allows 10 ms of CPU per request. On 2026-12-23 pages used 8 to 300 ms, yet 400 requests in 45 seconds all succeeded. Cloudflare began enforcing it on 2026-12-24, shown to readers as error 1102 (status 503). `enableCacheInterception` in `open-next.config.ts` now sends stored pages without starting the Next.js server, and the archive and reference list are kept in the edge cache. Every published page is made at build time (`generateStaticParams` has no cut-off), because each deploy starts with an empty page store. Pages that must be built on request still go over the limit and can fail. Workers Paid would lift it, after another deploy.

Cloudflare also rejects a Worker that takes over 1 second to load (error 10021). The first deployment failed on this. `"minify": true` in `wrangler.jsonc` fixed it, with startup at 241 ms.

## Automatic deploys

A push to `main` builds and deploys to Cloudflare once lint, types, tests and the test build pass. Other branches do not deploy. The job needs these GitHub Actions secrets:

| Secret | Value |
| :--- | :--- |
| `CLOUDFLARE_API_TOKEN` | A token from the "Edit Cloudflare Workers" template, plus Account > Hyperdrive > Read |
| `CLOUDFLARE_ACCOUNT_ID` | The account ID shown on the Workers & Pages page |
| `DATABASE_URL`, `AUTH_SECRET` | Same as `.env`. The build reads content from the database |

The Worker keeps its own secrets on Cloudflare, uploaded by `cf:setup`. `NEXT_PUBLIC_` values are written in the workflow, so change them there as well as in `.env`.

## Domain

Registered at GoDaddy, with DNS at Cloudflare (`dylan` and `hadlee.ns.cloudflare.com`). `wrangler.jsonc` attaches both addresses to the Worker, which manages their DNS records. `cloudflare/worker.mjs` redirects plain HTTP and the bare domain to `https://www.thoughtswhatever.in`, the canonical address.

## How it differs from Vercel

- **Database.** Each request gets its own Prisma client (`src/lib/prisma.ts`), because Workers cannot share sockets between requests. It connects only through Hyperdrive: Supabase's certificate comes from a private CA that Workers rejects.
- **Secrets.** OpenNext compiles all of `.env` into the Worker source. `cloudflare/strip-env.mjs` removes everything except `NEXT_PUBLIC_` values, so always build with `cf:build`.
- **Edge cache.** Cloudflare does not cache Worker responses by itself. `cloudflare/worker.mjs` caches covers, optimized images, the search index, RSS, the sitemap and the public pages, including the archive and the reference list. The rules are in `cloudflare/edge-cache.mjs`. Pages are kept for 5 minutes, so an admin edit, a deletion or an unpublish can take that long to show. Only the page for each reference is left out, so a rights change there shows at once. The Cache API has no effect on `workers.dev`, only on the real domain.
- **Cover images.** OpenNext's optimizer reads same-site images from static files only, so `cloudflare/worker.mjs` routes `/api/cover/` back through the app.
- **Client IP.** `X-Forwarded-For` can be forged on Cloudflare. Use `clientIp()` from `src/lib/runtime.ts`.
- **Background work.** Anything not awaited is cancelled after the response unless passed to `runAfterResponse()`.
- **Backups run nightly instead of after each edit**, at 01:00 Kolkata time, straight after scheduled publishing. They hold all content but no passwords, sessions or visitor events, stay in the `thoughts-whatever-backups` bucket for 30 days, and can be restored from `/admin/system` by a super admin. A failure adds a critical notification in the admin.
- **Cleanup runs nightly after the backup** (`/api/cron/cleanup`). It deletes expired sessions, and visitor events over 400 days old.
- **Rate limits** are counted per isolate, so they are looser than the configured numbers.

## Decisions from the upgrade

- **`src/middleware.ts` stays, despite the deprecation warning.** Its replacement, `proxy.ts`, runs on the Node runtime, and OpenNext's support for that is experimental.
- **`readSession()` is async.** Always `await` it: an un-awaited Promise is truthy and would look like a valid session.
- **File tracing.** Paths built from `process.cwd()` in `src/lib` carry `turbopackIgnore`, and `next.config.js` sets `outputFileTracingExcludes`. Without them Next traces the whole project, including personal exports, into the server bundle.
- **`public/media/` is not deployed.** Nothing references it, and two files exceed the 25 MiB asset limit. See `public/.assetsignore`.
- **Linting** uses `eslint.config.mjs`, because `next lint` was removed. New React Compiler rules report as warnings.
- **Node 20.9 or later** is required. CI uses Node 22.
