# Thoughts Whatever Website Audit and Repair Master Plan

> Execute the checklist in order using the superpowers:executing-plans skill. Turn confirmed findings into small implementation batches with their own verification.

**Goal** — Audit the complete site, reproduce defects, and fix them in order of reader and editorial impact.

**Scope** — Interpret “vide coded” as “vibe-coded.” Look for incomplete flows, inconsistent interaction patterns, placeholder content, misleading states, duplicated logic that causes drift, and fragile data handling. Include video and audio playback in the media review. Judge the behavior and evidence, regardless of how the code was written.

**Architecture** — Use the live site for read-only baselines and a fresh worktree based on remote `main` for implementation. Reproduce writes and failures against an isolated database. Use existing components, services and test suites wherever they fit.

**Stack** — Next.js App Router, React, Tailwind, Prisma/PostgreSQL, Jest, Playwright, GitHub Actions and Vercel.

**Baseline recorded on 2026-11-06** — The homepage, archive, documentary listing, Reference catalogue, Goddess reader, search, contact and admin login returned HTTP 200. The Goddess reader response did not contain the old hosted-reading gate. These are response checks only. Browser interactions, mobile rendering and authenticated workflows still need verification. The primary checkout contains unrelated changes and its cached `origin/main` is stale. Fetch remote `main` before selecting the code baseline.

## Priorities and evidence

| Priority | Criteria | Examples to investigate |
| --- | --- | --- |
| P0 | A confirmed access, privacy or data integrity failure | Private draft exposure, unauthorized edits, lost work |
| P1 | A key reader or editorial journey is blocked | Unusable mobile navigation, reader or player failure, search failure, failed publishing |
| P2 | A journey works with meaningful friction | Poor keyboard access, broken localization, misleading empty states, slow rendering |
| P3 | Localized polish or maintenance issue | Inconsistent spacing, redundant copy, dead code with confirmed maintenance cost |

Record each finding with its route and fixture, environment, viewport, theme and language, steps to reproduce, expected and actual behavior, screenshot or trace, owning file, priority, and verification result. Mark uncertain observations as leads. An HTTP 200 alone cannot close a browser issue.

## Wave 0 — Establish the baseline

- [ ] Fetch `origin/main`, record its SHA and the production deployment SHA, and create a dedicated audit worktree. Compare the two before attributing a live issue to current source.
- [ ] Inventory pages from App Router and the published sitemap. Visit each public route template and check published internal URLs in rate-limited batches. Use representative fixtures for dynamic variants and explicitly record any URLs or flows that could not be checked.
- [ ] Reuse `playwright.config.ts`, `e2e/ci-smoke.spec.ts`, the public-reading and reliability suites, and the existing CI workflow. Confirm commands and fixtures against the fetched branch.
- [ ] Start the findings register. Capture a baseline at 320, 390, 768, 1024 and 1440 CSS pixels, plus short landscape. Use desktop Chromium for coverage and exercise touch and WebKit on high-risk reader flows where available. Record gaps in real-device coverage.

## Wave 1 — Shared public UI and discovery

- [ ] Exercise navigation, search overlay, mobile menu, reading settings, bookmarks, and footer through the normal header and page links. Test narrow widths and short viewports with controls open. Check horizontal overflow, focus order and restoration, Escape, touch scrolling, and reduced motion.
- [ ] Walk Home → Writing/Blog/Documentary → article, Home → Series → episode, and Archive/Authors → filtered results. Check deep links, back navigation, no-results states, filters, pagination, long Bengali text, and Bengali/English settings in light, sepia, and dark.
- [ ] Trace confirmed shared defects through `src/components/layout/`, `src/components/search/`, `src/components/providers/`, and `src/components/reader/reading-settings.tsx`. Fix common causes once and verify affected templates.

## Wave 2 — Articles, Reference and media

- [ ] Check article and episode layouts, links, cover loading, tables, reading preferences, and saved state. Exercise documentary video embeds where present, including start, pause, mobile fullscreen, and unavailable media.
- [ ] Walk Reference catalogue → edition → reader or listener. Sample reading-only, downloadable where configured, external, and restricted entries. Check long books and page jumps, thumbnail failure, playback seeking and captions, direct URLs, and valid user-facing fallback states.
- [ ] Verify the Goddess entry specifically. Open reading from the catalogue and details, sample first, middle and last pages, and check for the absence of a public rights label and download control.
- [ ] Trace confirmed failures through `src/app/documentary/`, `src/app/reference/`, `src/components/reader/`, `src/components/reference/`, and the rights engine. Preserve each edition's intended access and download behavior.

## Wave 3 — Editorial workflows, data, and access

- [ ] Use seeded accounts and a disposable database for login, password reset, draft recovery, preview, scheduling, publish/unpublish, media management, Reference editing, and newsletter confirmation. Check expired sessions, restricted roles, failed requests, duplicate submissions, and interrupted writes. Use a test mail sink.
- [ ] Review server-side permission checks, input validation, response shapes, loading and error feedback, and consistency between public and admin views. Exercise critical workflows end to end with existing auth, article, newsletter, and admin Playwright suites.
- [ ] Audit other admin routes for usability and valid states. Test destructive actions and external integrations only in an isolated environment with fixtures or mocks.

## Wave 4 — Performance, accessibility, and release

- [ ] Check representative homepage, listing, article, Reference reader and admin routes for keyboard access, contrast, media labels, image dimensions and loading, console errors, large requests, duplicate fetches, and layout shifts. Capture before/after measurements under the same conditions for performance fixes.
- [ ] Inspect canonical URLs, sitemap, robots, social previews, redirects, broken internal links, and missing-page recovery. Compare with current route behavior and published visibility rules.
- [ ] Group repairs by shared cause. Reproduce each defect before editing, use the smallest patch, and add a regression test when current coverage would miss the failure. Run focused tests and browser checks per batch, then lint, typecheck, Jest, production build and CI smoke tests for release.
- [ ] Verify the preview before merging. After production deployment, recheck affected journeys and confirm the deployed commit. If deployment fails, record the actual provider status and keep the result marked pending.

## Completion criteria

Every route family has a coverage result and critical journeys pass under their supported conditions. Every confirmed P0 and P1 issue has a verified fix or an explicit external blocker. Remaining issues carry a priority and repro. Each merged batch has test evidence and a production verification result or an identified deployment blocker.
