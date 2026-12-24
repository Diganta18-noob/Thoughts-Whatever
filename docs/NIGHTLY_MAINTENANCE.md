# Nightly publishing and maintenance

On Cloudflare, the Worker calls `/api/cron/publish` and then `/api/cron/backup` at 01:00 IST. See `CLOUDFLARE_MIGRATION.md`. The rest of this page describes the earlier Vercel setup and the optional maintenance worker.

The Vercel configuration schedules only `/api/cron/publish` in the 1 AM IST window. Set `CRON_SECRET` in Vercel. Publishing uses a conditional database update and invalidates the public cache. The legacy `/api/cron/automation` route is removed. CI checks the schedule and the route removal to prevent the backup pipeline from returning to Vercel cron.

Run `npx tsx scripts/run-nightly-maintenance.ts` from a full checkout on a separate worker, scheduled in the same 1 AM IST window. Set `NIGHTLY_MAINTENANCE_ENABLED=true` only on that worker. Supply its database, storage, and mail configuration there. Verify access to the directories and remote bucket the backup engine is expected to cover. First use a disposable database, an isolated backup bucket, and test mail settings. Run a backup and restore test and inspect coverage before enabling production.

The worker claims the IST date through an existing unique AuditLog ID. Concurrent starts skip the held claim. Same-day retries can take a FAILED claim. A crash can leave RUNNING in place. Before manually changing a stale RUNNING claim to FAILED, confirm the worker has stopped and check for partial side effects. Automatic claim expiry is intentionally absent so a slow backup cannot overlap with a replacement. Configure job failure alerts and check the individual backup artifacts.

Before promoting the Vercel change, manually exercise the preview publisher with a disposable database and authenticate both requests. Verify one due article is published on the first request and zero on the second. Coordinate the first production worker execution with the retirement of the old Vercel automation schedule so the two paths do not run maintenance for the same night.
