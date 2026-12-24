# Project bug register · 12 December 2026

Scope covers the active checkout, project-wide TypeScript and lint checks, Jest, and manual review of admin analytics and scheduled work. Temporary checkout copies are excluded. Status refers to local code. Production data, browser behavior and deployment still require verification.

| ID | Impact | Finding and reproduction | Status |
| --- | --- | --- | --- |
| 01 | High | Select Yesterday or Today. Both previously returned two days of traffic. All time returned only 30 days. Compare CSV dates with the filter. | Fixed in analytics route and getDailyTrend. UTC boundary regression test added. |
| 02 | High | Select Yesterday with views today. Sources included today and series included all dates. | Fixed with matching period filters. |
| 03 | High | Rapidly switch periods on a slow connection. A late response could replace the newer selection and export stale JSON. | Fixed with request cancellation and period checks. |
| 04 | Medium | A zero-view day drew an 8% bar. The sessions legend had no plotted series. | Fixed with paired bars and keyboard-accessible values. |
| 05 | Medium | Failed referral queries showed 100% direct traffic. Internal thoughtswhatever.in links fell under external traffic. | Fixed error propagation and domain recognition. Host classification remains heuristic. |
| 06 | High | Run typecheck with nested temporary checkouts and three global test scripts. Duplicate declarations stopped compilation. | Fixed scope in tsconfig, Jest and standalone scripts. |
| 07 | Medium | Run Jest with --detectOpenHandles. The cleanup interval in src/lib/rate-limit.ts kept workers alive. | Fixed by releasing the timer's hold on Node. |
| 08 | High | Production revision 7175515 has two automation triggers and reader ingestion paused by default. Empty charts can indicate missing telemetry. | Open. Confirm the deployed revision, worker backup coverage and ingestion before interpreting activity. |
| 09 | Medium | Scroll completion divides event counts by page views. Repeat events and missing beacons affect the ratio. | Label clarified. Unique reader completion requires a consistent per-view identifier. |
| 10 | Medium | The source report groups full referrer URLs and series reporting groups every matching piece and session. Large all-time queries can be expensive. | Open. Measure database plans with realistic volumes before introducing rollups. Live refresh skips these queries. |
| 11 | High | Save a piece that has a card thumbnail. The editor did not send the field, so the save cleared it. | Fixed in `src/lib/piece-payload.ts`. A test compares the editor's fields with the server's. |
| 12 | High | Copy an admin cookie, then log out or change the password. The copy worked for up to 30 days. | Fixed. Each request checks that the session is still live, cached for up to a minute. |
| 13 | High | Sign in as a viewer and add an admin, restore a backup or list subscribers. | Fixed. Every admin route checks the role, and a test calls each one as a viewer. |
| 14 | High | Restore a backup. Author and tag links, version history and the reference library were lost. | Fixed. Backup and restore share the table list in `src/lib/system/backup/tables.ts`. Older archives keep current rows for what they lack. |
| 15 | High | No backup had run since 5 December 2026. | Fixed with `/api/cron/backup`. It starts running once deployed. |
