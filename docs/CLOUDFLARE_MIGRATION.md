# Cloudflare Workers migration

Goal: move hosting from Vercel to Cloudflare Workers through `@opennextjs/cloudflare`. Vercel stays live until the Workers deployment has been tested. Work happens on the `cloudflare-migration` branch.

## Status

- [x] 1. Upgrade to Next.js 16 and React 19 (OpenNext no longer supports Next 14)
- [x] 2. Run on the Workers runtime locally
- [ ] 3. Create the Cloudflare resources and secrets below, then deploy to `workers.dev`
- [ ] 4. Test there: admin login, editing, uploads, email, scheduled publishing
- [ ] 5. Replace the backup, restore and maintenance tools, which need a local disk
- [ ] 6. Replace the Vercel deploy job in `.github/workflows/ci-cd.yml`
- [ ] 7. Switch the domain, then retire Vercel

## Commands

- `npm run cf:build`: build the Worker, then strip private values from it
- `npm run cf:preview`: build and run it locally. **Uses the database in `.env`, which may be the live one.**
- `npm run cf:deploy`: build and deploy

## Resources to create

Run once, after `npx wrangler login`. Requires the Workers Paid plan. Put the printed ids in `wrangler.jsonc`.

| Resource | Command |
| :--- | :--- |
| Page cache | `npx wrangler r2 bucket create thoughts-whatever-next-cache` |
| Revalidation records | `npx wrangler d1 create thoughts-whatever-tag-cache` |
| Database connection | `npx wrangler hyperdrive create thoughts-whatever-db --caching-disabled --connection-string="..."` |

Use Supabase's direct connection string for Hyperdrive. `--caching-disabled` matters: by default Hyperdrive caches query results, so the admin would show stale data after an edit.

Every private variable in `.env.example` that is in use must be set with `npx wrangler secret put NAME`, except `DATABASE_URL` and `DIRECT_URL`, which Hyperdrive replaces. `CRON_SECRET` is also required, or scheduled publishing is refused. `NEXT_PUBLIC_` values are read at build time.

## How it differs from Vercel

- **Database.** Each request gets its own Prisma client (`src/lib/prisma.ts`), because Workers cannot share sockets between requests. It connects only through Hyperdrive: Supabase's certificate comes from a private CA that Workers rejects.
- **Secrets.** OpenNext compiles all of `.env` into the Worker source. `cloudflare/strip-env.mjs` removes everything except `NEXT_PUBLIC_` values, so always build with `cf:build`.
- **Edge cache.** Cloudflare does not cache Worker responses by itself. `cloudflare/worker.mjs` caches covers, optimized images, the search index, RSS and the sitemap. The Cache API has no effect on `workers.dev`, only on the real domain.
- **Cover images.** OpenNext's optimizer reads same-site images from static files only, so `cloudflare/worker.mjs` routes `/api/cover/` back through the app.
- **Client IP.** `X-Forwarded-For` can be forged on Cloudflare. Use `clientIp()` from `src/lib/runtime.ts`.
- **Background work.** Anything not awaited is cancelled after the response unless passed to `runAfterResponse()`.
- **Automatic backup after each edit is off on Workers.** It loads every table into memory, and an isolate has 128 MB. Until step 5, run `scripts/run-nightly-maintenance.ts` elsewhere.
- **Rate limits** are counted per isolate, so they are looser than the configured numbers.

## Decisions from the upgrade

- **`src/middleware.ts` stays, despite the deprecation warning.** Its replacement, `proxy.ts`, runs on the Node runtime, and OpenNext's support for that is experimental.
- **`readSession()` is async.** Always `await` it: an un-awaited Promise is truthy and would look like a valid session.
- **File tracing.** Paths built from `process.cwd()` in `src/lib` carry `turbopackIgnore`, and `next.config.js` sets `outputFileTracingExcludes`. Without them Next traces the whole project, including personal exports, into the server bundle.
- **`public/media/` is not deployed.** Nothing references it, and two files exceed the 25 MiB asset limit. See `public/.assetsignore`.
- **Linting** uses `eslint.config.mjs`, because `next lint` was removed. New React Compiler rules report as warnings.
- **Node 20.9 or later** is required. CI uses Node 22.
