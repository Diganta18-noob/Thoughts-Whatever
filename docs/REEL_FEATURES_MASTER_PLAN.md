# Reel Features Master Plan

Written 2026-12-27. **Status: approved 2026-12-27, all seven items.** Work is uncommitted in the local folder.

Source: [the "Part 4" reel by samajhgaya.tech](https://www.instagram.com/reel/Dha6RFbxOyD/), 80 seconds, 30 prompts for making an app "production ready".

How it was read: frames every 2 seconds, plus the full caption. All 30 on-screen items match the caption. **Not covered:** the soundtrack was not transcribed. The first 19 seconds were measured and are continuous sound, like music, and there is no subtitle track. Anything said only aloud is missing here.

The code was checked at `756c3b2`, which has the same files as `origin/main` (`7a9b631`). Live figures come from public pages on 2026-12-27.

## 1. Every item in the reel

| # | Item | State here | Reason |
|---|------|-----------|--------|
| 1 | Firewall (WAF) | Unknown | A Cloudflare dashboard setting; the repo cannot show it. Owner step A |
| 2 | DDoS protection | Already there | Cloudflare provides it for the site's domain |
| 3 | Block SSRF | Partly | Covers only fetch approved hosts. The admin webhook test fetches any address. **Item 5** |
| 4 | Encrypt sensitive fields | Not a fit | Passwords are hashed, and there is no payment or health data |
| 5 | mTLS between services | Not a fit | One app, no separate services |
| 6 | Expiring signed URLs | Already there | Draft previews expire and uploads are signed. Published media is meant to be public |
| 7 | One text for every login error | Partly | Login does this. "Forgot password" can still reveal which emails exist. **Item 4** |
| 8 | Show logged-in devices | Partly | Security Center lists and revokes sessions but does not mark the current one. **Item 4** |
| 9 | Access gateway on admin | Missing | Owner step B |
| 10 | Restrict outgoing traffic | Not a fit | Few fixed destinations; item 5 covers the one open address |
| 11 | Tamper-proof audit log | Partly | There is a log and no delete button, but failed logins are never written, so that count is always 0. **Item 4**. True tamper-proofing needs a database change; not planned |
| 12 | Many regions | Not a fit | Pages are already cached at the edge. The reel itself says to wait for growth |
| 13 | Limit per customer | Partly | Limits exist but are counted separately per server copy. Already step 11 in `SYSTEM_DESIGN.md` |
| 14 | Prevent cache stampedes | Mostly there | Stored pages, a refresh queue and edge copies |
| 15 | Job priorities | Not a fit | Three nightly jobs that already run in order |
| 16 | Event streaming | Not a fit | Far too little traffic |
| 17 | Archive old data | Already there | Nightly cleanup keeps 400 days of events |
| 18 | Service discovery | Not a fit | One app |
| 19 | Separate pools | Not a fit | One app and one database |
| 20 | Materialized views | Not now | Daily totals are step 10 in `SYSTEM_DESIGN.md` and need a database change |
| 21 | Ctrl+K palette | Partly | Admin has a full one. The public one finds pieces only and has no arrow keys. **Item 2** |
| 22 | Onboarding tour | Not a fit | Readers arrive to read one piece; a tour would interrupt them |
| 23 | Hide advanced options | Missing | The editor shows all eight side panels at once. **Item 7** |
| 24 | Autosave and restore drafts | Already there | `use-editor-recovery.ts`, with tests |
| 25 | Long forms in steps | Not a fit as steps | Editing jumps around; collapsible panels suit it better. **Item 7** |
| 26 | Search filters | Partly, with faults | See item 1 below. **Items 1 and 2** |
| 27 | Deep links | Partly | Search type is missing from the address, and archive "Previous page" always goes to page 1. **Items 1 and 2** |
| 28 | Tooltips | Partly | Browser-default hints only, which touch and keyboard users miss. **Item 3** |
| 29 | Bulk actions | Missing | Pieces can only be changed one at a time. **Item 6** |
| 30 | Dates and money by country | Partly | Dates follow the language setting except on Bookmarks. No prices exist. **Item 3** |

## 2. What to build, in order

Size: S is a few files, M is a feature with its own tests.

### Item 1. Make the archive filters truthful (S, high value) — status: done 2026-12-27

Today every author and tag shows the count "1", because the number is hard-coded. Of 42 author and tag filters, 12 match no published piece, and so does "ব্লগ".

- Show real counts of published pieces; hide filters that match nothing, unless currently selected.
- Read years from all pieces, not the newest 100 (limit 9 in `SYSTEM_DESIGN.md`).
- Make "Previous page" go back one page and keep the filters.
- Files: `src/lib/pieces.ts`, `src/lib/archive-facets.ts`, `src/app/archive/page.tsx`.
- Risk: the menu is cached to protect the database, so the cache stays and its key changes with the new shape. No schema change.
- Check: tests for counts, hidden filters and page links; compare counts with result lists in the browser.

### Item 2. Better search and Ctrl+K (M, high value) — status: done 2026-12-27

- `/search?q=…&kind=…` keeps the chosen type when shared or reloaded; add an author filter; hide types with no pieces.
- In the Ctrl+K box: arrow keys and Enter, plus jumps to site pages such as Series and Bookmarks.
- Files: `src/components/search/search-dialog.tsx`, `use-search.ts`, `src/app/search/search-client.tsx`.
- Risk: Enter must not fire while a Bengali keyboard is still composing a word. No new server calls.
- Check: extend `use-search.test.tsx`; keyboard and phone-width check.

### Item 3. Tooltips and matching dates (S, medium value) — status: done 2026-12-27

- Changed while building: used a small CSS-only hint (`src/components/ui/hint.tsx`) instead of `ui/tooltip.tsx`, so public pages load no extra tooltip library.
- Use the existing, unused `ui/tooltip.tsx` on header and article icon buttons, so hints also appear on keyboard focus. Labels follow the language setting.
- Bookmarks dates and counts follow the language setting.
- Files: `src/components/layout/site-header.tsx`, `src/components/reader/*`, `src/app/bookmarks/bookmarks-client.tsx`, `src/lib/i18n/`.
- Risk: more script on every public page; measure the build size and drop back to plain hints if it grows noticeably. Touch screens do not show tooltips, so labels stay on the buttons.
- Check: component tests; hover, focus and mobile check.

### Item 4. Sign-in safety (S, high value for the owner) — status: done 2026-12-27

- "Forgot password" gives the same answer whether or not the email exists or the mail server fails, and does not wait for the email.
- Record failed logins, so Security Center can show them.
- Mark "This device" in the session list.
- Files: `src/app/api/admin/{login,forgot-password,security}/route.ts`, `src/lib/audit.ts`, the security page.
- Risk: when email is broken, the form no longer says so; the failure goes to the server log and audit log instead. An existing test expects the old error and must change. Failed attempts add small database writes, held down by the login limit.
- Check: route tests, then a sign-in on a throwaway database.

### Item 5. Safe webhook addresses (S, low value) — status: done 2026-12-27

- Accept only `https` public addresses, do not follow redirects, stop after 8 seconds.
- Files: `src/app/api/admin/developer/webhooks/route.ts` and a small helper in `src/lib/`.
- Risk: low. Only an admin can reach it, and Cloudflare already keeps such requests on the public internet.
- Check: tests for private, local and redirecting addresses.

### Item 6. Bulk actions on pieces (M, medium value for the editor) — status: done 2026-12-27

- Tick several pieces, then publish, move to draft or archive, with a confirmation. No bulk delete.
- Files: a new `src/app/api/admin/pieces/bulk/route.ts`, `pieces-list-client.tsx`.
- Risk: the highest here, since it changes live pieces. It must reuse the publish permission, scheduled-piece protection, history snapshot, audit entry and page refresh, with a cap of 50.
- Check: route tests for each role and for partial failure; browser check on a throwaway database only.

### Item 7. Calmer editor (S, medium value for the editor) — status: done 2026-12-27

- Make Sources, Timeline and Excerpt & SEO collapsible, closed by default when empty. A closed panel with an error opens itself.
- Files: `src/components/admin/piece-editor.tsx`.
- Risk: hiding a field with an error; covered by the rule above.
- Check: component tests; draft recovery tests still pass.

## 3. Steps only the owner can do

- **A. Firewall.** In Cloudflare, confirm the managed firewall rules are on for the domain and add a rate limit for `/api/admin/login`.
- **B. Gateway on admin.** Put Cloudflare Access in front of `/admin` and `/api/admin`. `wrangler.jsonc` also keeps the `workers.dev` address on, so protect or turn off that address too, or it bypasses the gateway.

## 4. How the work will be done

- One item at a time, tests first. After each: `npm run typecheck`, `npm run lint`, related Jest tests, then a desktop and mobile browser check. This file's status is updated before the next item.
- Public pages can be checked locally with reader events switched off, reading the live database only.
- Admin items need a throwaway local Postgres. This computer has none on its path, so approval includes downloading a portable copy outside the repo. The `.env` database is never used for admin checks.
- No schema change, commit, push or deploy is part of this plan. AI prompts are not touched.
