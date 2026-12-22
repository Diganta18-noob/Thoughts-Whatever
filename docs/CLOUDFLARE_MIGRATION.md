# Cloudflare Workers migration

Goal: move hosting from Vercel to Cloudflare Workers through `@opennextjs/cloudflare`. Vercel stays live until the Workers deployment has been tested. Work happens on the `cloudflare-migration` branch.

## Status

- [x] 1. Upgrade to Next.js 16 and React 19 (OpenNext no longer supports Next 14)
- [ ] 2. Workers runtime: OpenNext config, per-request Prisma client with `@prisma/adapter-pg`, ISR cache, images, cron trigger, runtime file reads (`quote-card`, `llms.txt`)
- [ ] 3. Move media over 25 MiB (`public/media/reference/debabrata-biswas/`) to R2
- [ ] 4. Rework admin backup, restore and maintenance, which need a local disk
- [ ] 5. Deploy to `workers.dev` and test, including admin login, uploads and email
- [ ] 6. Switch the domain, then retire Vercel

## Decisions from the upgrade

- **`src/middleware.ts` stays, despite the deprecation warning.** Its replacement, `proxy.ts`, runs on the Node runtime, and OpenNext's support for that is experimental.
- **`readSession()` is async.** Always `await` it: an un-awaited Promise is truthy and would look like a valid session.
- **File tracing.** Paths built from `process.cwd()` in `src/lib` carry `turbopackIgnore`, and `next.config.js` sets `outputFileTracingExcludes`. Without them Next traces the whole project, including personal exports, into the server bundle.
- **Linting** uses `eslint.config.mjs`, because `next lint` was removed. New React Compiler rules report as warnings.
- **Node 20.9 or later** is required. CI uses Node 22.
