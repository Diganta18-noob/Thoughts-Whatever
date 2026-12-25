# Graph Report - thoughts-whatever  (2026-12-25)

## Corpus Check
- 711 files · ~773,140 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 27 file(s) not represented in the graph (top: .log 19, (none) 4, .example 1)

## Summary
- 3789 nodes · 9571 edges · 215 communities (177 shown, 38 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 106 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ac651cbe`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- useLanguage
- docs-assembler.ts
- article-view.tsx
- deploy
- @prisma/client
- editorial-image.tsx
- backup/engine.ts
- process-content.ts
- package.json
- ✅ Transliteration Loop Engineering System - COMPLETE
- dependencies
- Transliteration System Test Documentation
- 📋 Complete Variable Reference
- repair-danda.ts
- Master Memory & Project Intelligence — Thoughts Whatever
- scripts
- Event Taxonomy & Dictionary — Thoughts Whatever
- T
- ref_node_fs
- components.json
- Reference Listening Room — Synced Bengali Audio Archive
- UI Foundation — Danda Repair & Primitive Layer
- compilerOptions
- ref_node_child_process
- admin-layout-client.tsx
- perf-after-benchmark.ts
- Thoughts Whatever — Visual Reference Archive
- codemod-admin-tokens.ts
- setup.mjs
- codemod-admin-controls.ts
- 2. Admin API Endpoints (Protected by JWT Session Cookie)
- letter-confirmation.ts
- codemod-admin-structure.ts
- sync-reference-audio-manifest.ts
- repair-reference-caption-timing.py
- Thoughts Whatever — Visual Asset System
- prisma.ts
- requireAdmin
- @playwright/test
- bengali.ts
- 4. Endpoints & Routes
- app/layout.tsx
- analytics.ts
- media/page.tsx
- piece-editor.tsx
- Audio Transcription Guide — Thoughts Whatever
- Button
- logo.tsx
- bengali.ts
- next
- 3. Core Features & Functional Requirements
- publish/route.ts
- command-palette.tsx
- System Design and Scaling Plan
- settings/page.tsx
- requirePermission
- Thoughts.Whatever performance investigation — 2026-09-27
- react-hot-toast
- banglaToEnglish
- event/route.ts
- attention/page.tsx
- Thoughts Whatever SEO audit
- Cover Image Payload Fix — Implementation Plan
- performance-reference.ts
- Thoughts Whatever Website Audit and Repair Master Plan
- guard
- useEditorRecovery
- reset-password-route.test.ts
- seo-scanner.ts
- Common Errors & Solutions
- Authentication & Password Recovery Architecture — Thoughts Whatever
- @testing-library/jest-dom
- @jest/globals
- import-goddess-reference.ts
- admin-design-preview.tsx
- prompts/[id]/page.tsx
- seo-engine/layout.tsx
- Transliteration Loop Engineering System
- Brand Guidelines — Thoughts Whatever (t.w)
- CLAUDE.md — Thoughts Whatever
- Admin production behavior
- Thoughts Whatever
- editorial-intelligence.ts
- Rules Document — AI & Development Boundaries
- Input
- validation.ts
- audit.ts
- Ctx
- nav.ts
- login-security.test.ts
- Files & Locations
- edge-cache.mjs
- Design System & Aesthetics — Thoughts Whatever
- tailwindcss
- admin-header-chrome.tsx
- ref_path
- admin-pieces.ts
- Usage Examples
- Key Features
- auth.ts
- Master Prompt — Admin Password Reset
- Performance investigation plan
- eslint.config.mjs
- system/notifications.ts
- bcryptjs
- Complete Routes Intelligence — Thoughts Whatever
- bookmarks-provider.tsx
- Setup & Installation
- How It Works
- Admin design audit and repair — 2026-10-24
- Public website quality cleanup
- SCREENSHOT_ISSUES.md
- Commands
- revisions/route.ts
- Migration Script Details
- Troubleshooting
- Project Agent Guidelines — Thoughts Whatever
- Auto Prompt Saver Rule
- Admin usability implementation plan
- next.config.js
- Configuration
- Support & Maintenance
- Performance
- Best Practices
- vercel.json
- REFERENCE_ACTIVITY.md
- recommendations/route.ts
- BUG_REGISTER.md
- CONTENT_AUTOMATION.md
- LETTER_DELIVERY.md
- MEDIA_LIBRARY.md
- brief.md
- SCROLLING.md
- postcss.config.mjs
- toBengaliNumber
- websites.ts
- mini-player.tsx
- site-header.tsx
- Cloudflare Workers migration
- automation/route.ts
- [token]/page.tsx
- migrate-to-cloudinary.ts
- posthog-client.ts
- pieces/[id]/page.tsx
- format.ts
- subscribers/route.ts
- useLanguageSafe
- env
- CommandPalette
- unauthorized/page.tsx
- Changes — 6 Dec 2026
- transcription-engine.ts
- 2. Entity Model Definitions
- full_e2e
- admin-layout-client.tsx
- [slug]/route.ts
- goals/route.ts
- reference-refresh.test.ts
- absoluteUrl
- archive/page.tsx
- verify
- bengali.ts
- steps
- postgres
- jobs/page.tsx
- cron/backup/route.ts
- blog/[slug]/page.tsx
- Implementation Roadmap & Phases — Thoughts Whatever
- cleanup/route.ts
- piece-editor-types.ts
- with
- performance-trace.ts
- widgets/route.ts
- cover-image.tsx
- review-status-guard.test.ts
- react
- CI_CD.md
- bangla-sahityer-timeline/page.tsx
- images.ts
- seo.tsx
- pieces.ts
- language-provider.tsx
- confirmToast
- useTranslation
- app/page.tsx
- progress-provider.tsx
- reading-provider.tsx
- activity/page.tsx
- markdown.ts
- pipeline.ts
- bengaliSlug
- content-graph/page.tsx
- mailer.ts
- notifications/route.ts
- nightly-backup-restore.test.ts
- maintenance/orchestrator.ts
- AudioTranscribe
- cn
- upload.ts

## God Nodes (most connected - your core abstractions)
1. `cn()` - 236 edges
2. `next` - 225 edges
3. `react` - 145 edges
4. `requireAdmin()` - 144 edges
5. `prisma` - 143 edges
6. `lucide-react` - 106 edges
7. `useLanguage()` - 102 edges
8. `Button` - 97 edges
9. `requirePermission()` - 59 edges
10. `piecePath()` - 54 edges

## Surprising Connections (you probably didn't know these)
- `Phase 1: Foundation, Design System & Database (Completed ✅)` --references--> `Tag`  [INFERRED]
  Phases.md → src/components/i18n/t.tsx
- `What was verified while writing this` --references--> `verifyPassword()`  [INFERRED]
  docs/superpowers/plans/2026-08-17-admin-password-reset.PROMPT.md → src/lib/auth.ts
- `Decisions from the upgrade` --references--> `readSession()`  [INFERRED]
  docs/CLOUDFLARE_MIGRATION.md → src/lib/auth.ts
- `Architecture and request path` --references--> `requireAdmin()`  [INFERRED]
  docs/performance/INVESTIGATION.md → src/lib/auth.ts
- `8. Backend Architecture & Authentication Flow` --references--> `requireAdmin()`  [INFERRED]
  Memory.md → src/lib/auth.ts

## Import Cycles
- None detected.

## Communities (215 total, 38 thin omitted)

### Community 0 - "useLanguage"
Cohesion: 0.15
Nodes (35): framer-motion, AlsoFeaturedStacked(), AlsoFeaturedStackedProps, FeaturedSeriesHero(), FeaturedSeriesHeroProps, FeaturedHeroSpread(), SupportingEditorialItem(), LatestEpisodes() (+27 more)

### Community 1 - "docs-assembler.ts"
Cohesion: 0.09
Nodes (43): computeFileHash(), ContentManifest, hasFileChanged(), loadManifest(), MANIFEST_PATH, saveManifest(), updateFileHash(), analyzeEpisode() (+35 more)

### Community 2 - "article-view.tsx"
Cohesion: 0.14
Nodes (21): AttentionTracker(), collectBlocks(), snippet(), ViewTracker(), ViewTrackerProps, ArticleHero(), ArticleHeroProps, ArticleRightSidebar() (+13 more)

### Community 3 - "deploy"
Cohesion: 0.22
Nodes (10): concurrency, cancel-in-progress, group, concurrency, if, name, needs, runs-on (+2 more)

### Community 4 - "@prisma/client"
Cohesion: 0.06
Nodes (17): @prisma/client, APPLY, DEMO_WEBSITE_DOMAINS, prisma, SEED_BACKLINK_URLS, SEED_CAMPAIGN_NAMES, prisma, prisma (+9 more)

### Community 6 - "editorial-image.tsx"
Cohesion: 0.31
Nodes (8): EditorialImage(), EditorialImageProps, analyzeImage(), EditorialLayout, ImageMeta, ImageOrientation, probeCache, probeImageDimensions()

### Community 7 - "backup/engine.ts"
Cohesion: 0.22
Nodes (14): @aws-sdk/client-s3@^3.1104.0, check-disk-space@^3.4.0, @aws-sdk/client-s3, check-disk-space, backupDatabase(), backupStorage(), scanDir(), backupUploads() (+6 more)

### Community 8 - "process-content.ts"
Cohesion: 0.10
Nodes (32): cloudinary, cleanMarkdownBody(), EpisodeMeta, formatArticleBody(), generateEpisodeMetadata(), generateSeriesMetadata(), generateSocialCaptions(), SeriesMeta (+24 more)

### Community 9 - "package.json"
Cohesion: 0.05
Nodes (52): devDependencies, autoprefixer@^10.4.20, eslint@^9.39.5, ffmpeg-static@^5.3.0, jest@^29.7.0, jest-environment-jsdom@^29.7.0, @jest/globals@^29.7.0, postcss@^8.5.25 (+44 more)

### Community 10 - "✅ Transliteration Loop Engineering System - COMPLETE"
Cohesion: 0.04
Nodes (47): 1. Install Dependencies (if not already done), 2. Run the Migration Script, 3. Test the System, 4. Start Development Server, 5. Check the Admin Interface, Add New Transliteration Rules, ✅ Admin Interface, All Tests Pass ✅ (+39 more)

### Community 11 - "dependencies"
Cohesion: 0.04
Nodes (44): dependencies, class-variance-authority@^0.7.1, cloudinary@^2.10.0, clsx@^2.1.1, date-fns@^4.1.0, framer-motion@^12.12.0, lucide-react@^0.510.0, next@^16.5.3 (+36 more)

### Community 12 - "Transliteration System Test Documentation"
Cohesion: 0.04
Nodes (46): 1. Core Transliteration Tests (`src/lib/__tests__/transliterate.test.ts`), 2. Middleware Tests (`src/__tests__/middleware.test.ts`), 3. Prisma Middleware Tests (`src/lib/__tests__/prisma-middleware.test.ts`), Admin Interface, **autoTransliterate()**, **banglaToEnglish()**, **Bengali Detection**, Continuous Integration (+38 more)

### Community 13 - "📋 Complete Variable Reference"
Cohesion: 0.05
Nodes (39): 1. Installation, 2. Environment Variables, 3. Architecture, 4. Event Taxonomy & Property Dictionary, 5. Dashboard Structure, 6. Session Replay & Privacy, 7. Feature Flags & Experiments, 8. Testing & Troubleshooting (+31 more)

### Community 14 - "repair-danda.ts"
Cohesion: 0.08
Nodes (36): File Structure, Global Constraints, Self-Review, Task 1: Danda reversal logic, Task 2: Repair script, Task 3: Tokens, Tailwind mappings, dependencies, Task 4: Button, Task 5: Form primitives — Input, Textarea (+28 more)

### Community 15 - "Master Memory & Project Intelligence — Thoughts Whatever"
Cohesion: 0.15
Nodes (12): 10. API Inventory Overview, 11. Environment Variables & Security, 12. Technical Debt & Future Recommendations, 1. Project Overview, 2. Business Purpose & Problem Solved, 3. Technology Stack Breakdown, 4. Repository Structure, 5. System Architecture (+4 more)

### Community 16 - "scripts"
Cohesion: 0.06
Nodes (36): scripts, admin:hash, backfill:dimensions, build, cf:build, cf:deploy, cf:preview, cf:setup (+28 more)

### Community 17 - "Event Taxonomy & Dictionary — Thoughts Whatever"
Cohesion: 0.08
Nodes (24): `article_opened`, `bookmark_clicked`, Chrome & Preference Events, Content Analytics Events, `documentary_opened`, Engagement Events, `episode_completed` / `article_completed`, `episode_opened` (+16 more)

### Community 18 - "T"
Cohesion: 0.09
Nodes (39): 2.4 `Tag` (Taxonomy), 9. Database Architecture (Entity Overview), AuthorsPage(), metadata, revalidate, BlogPage(), metadata, revalidate (+31 more)

### Community 19 - "ref_node_fs"
Cohesion: 0.11
Nodes (13): file, output, secrets, written, broken, files(), routes, call() (+5 more)

### Community 20 - "components.json"
Cohesion: 0.10
Nodes (19): aliases, components, hooks, lib, ui, utils, iconLibrary, registries (+11 more)

### Community 21 - "Reference Listening Room — Synced Bengali Audio Archive"
Cohesion: 0.10
Nodes (19): 1. Motivation, 2. Design decisions, 3. Data model, 4.1 `extract.ts`, 4.2 `transcribe.ts`, 4.3 `align.ts` — the core, 4.4 `seed.ts`, 4. Build pipeline (+11 more)

### Community 22 - "UI Foundation — Danda Repair & Primitive Layer"
Cohesion: 0.11
Nodes (18): 1.1 The homepage ships corrupted text, 1.2 There is no UI primitive layer, 1.3 On the referenced libraries, 1. Motivation, 2. Design decisions, 3.1 The ambiguity, 3.2 Resolution strategy, 3.3 Scope of the scan (+10 more)

### Community 23 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 24 - "ref_node_child_process"
Cohesion: 0.11
Nodes (10): args, populated, server, target, files, WRITE, runs, samples (+2 more)

### Community 25 - "admin-layout-client.tsx"
Cohesion: 0.36
Nodes (7): AdminSidebar(), toggleGroup(), AdminSidebarProps, persistCollapsedGroups(), ADMIN_NAV_GROUPS, resolveActiveGroup(), resolveActiveHref()

### Community 26 - "perf-after-benchmark.ts"
Cohesion: 0.14
Nodes (7): computeStats(), runAfterBenchmark(), computeStats(), LatencyStats, runBenchmark(), computeStats(), run()

### Community 27 - "Thoughts Whatever — Visual Reference Archive"
Cohesion: 0.12
Nodes (15): 10. Loading States (Skeleton UI), 11. Mobile Reference Archive, 12. Tablet Reference Archive, 13. Readiness & Quality Verification Report, 1. Public Pages, 2. Writing, 3. Blog, 4. Documentary (+7 more)

### Community 28 - "codemod-admin-tokens.ts"
Cohesion: 0.16
Nodes (14): BGISH, files, HUE_TOKEN, leftover, LINEISH, neutralBgToken(), NEUTRALS, neutralTextToken() (+6 more)

### Community 29 - "setup.mjs"
Cohesion: 0.14
Nodes (10): bucket, config, env, hyperdriveId, must(), redact(), secrets, tagId (+2 more)

### Community 30 - "codemod-admin-controls.ts"
Cohesion: 0.18
Nodes (12): BUTTON_BOILERPLATE, endOfTag(), FIELD_BOILERPLATE, files, migrate(), renameCloser(), sizeFor(), Stats (+4 more)

### Community 31 - "2. Admin API Endpoints (Protected by JWT Session Cookie)"
Cohesion: 0.14
Nodes (13): 1.1 Ingest Analytics Event, 1.2 Quote Card Image Renderer, 1.3 Client Search Index, 1.4 Newsletter Subscription, 1. Public API Endpoints, 2.1 Admin Authentication, 2.2 Admin Analytics Query, 2.3 Article Management (+5 more)

### Community 32 - "letter-confirmation.ts"
Cohesion: 0.25
Nodes (9): jsonwebtoken@^9.0.2, jsonwebtoken, POST(), runtime, updateMany, verify, createLetterConfirmationToken(), signingSecret() (+1 more)

### Community 33 - "codemod-admin-structure.ts"
Cohesion: 0.21
Nodes (12): endOfTag(), files, isPanel(), migrateSelects(), normaliseRadius(), renameCloser(), renameTag(), SELECT_BOILERPLATE (+4 more)

### Community 36 - "Thoughts Whatever — Visual Asset System"
Cohesion: 0.15
Nodes (12): 1. The 3-Tier Asset Hierarchy, 2. Non-Breaking Fallback Architecture, 3. Storage & Filename Conventions, 4. Editorial Composition Guidelines, 5. API & Code Integration Reference, Components, Episode Cards (`thumbnailImage` - 16:9), Local Content Directories (+4 more)

### Community 37 - "prisma.ts"
Cohesion: 0.05
Nodes (18): main(), uploadImage(), main(), main(), reelsMapping, dynamic, metadata, GET() (+10 more)

### Community 38 - "requireAdmin"
Cohesion: 0.06
Nodes (53): autoMatchAndSyncReels(), LIVE_REELS, main(), ReelFeedItem, GET(), BACKUPS_DIR, dynamic, GET() (+45 more)

### Community 39 - "@playwright/test"
Cohesion: 0.16
Nodes (5): @playwright/test@^1.62.1, STORAGE_STATE, @playwright/test, { chromium }, fs

### Community 40 - "bengali.ts"
Cohesion: 0.10
Nodes (22): dynamic, GET(), maxDuration, runtime, BANGLA_MONTHS, BANGLA_SEASONS, bengaliIncludes(), bengaliSearchKey() (+14 more)

### Community 41 - "4. Endpoints & Routes"
Cohesion: 0.17
Nodes (11): 1. Executive Summary & Core Principle, 2. Data Model Hierarchy, 3. Server Guardrails & Invariants, 4. Endpoints & Routes, Admin Endpoints, Audio caption maintenance, Public Endpoints, Reference Library & Rights-Aware Digital Archive Architecture (+3 more)

### Community 42 - "app/layout.tsx"
Cohesion: 0.12
Nodes (19): RFC-7231, bengaliDisplay, bengaliSans, bengaliSerif, latinSans, latinSerif, metadata, mono (+11 more)

### Community 43 - "analytics.ts"
Cohesion: 0.09
Nodes (34): 2.3 Analytics Aggregation Flow, 1. Root Cause Analysis & Solution Summary, 2. Database Indexes Audit, 3. Vercel & Build Optimizations, Overview, Performance & Reliability Optimization Report, main(), GET() (+26 more)

### Community 44 - "media/page.tsx"
Cohesion: 0.09
Nodes (24): MediaItem, MediaLibraryPage(), executeDeleteMedia(), handleDeleteMedia(), handleFileUpload(), variantUrl(), AudioPreviewPlayer(), AudioPreviewPlayerProps (+16 more)

### Community 45 - "piece-editor.tsx"
Cohesion: 0.12
Nodes (18): EditorPiece, EditorSource, EditorTimeline, EMPTY_PIECE, Field(), Panel(), PieceEditor(), onKey() (+10 more)

### Community 46 - "Audio Transcription Guide — Thoughts Whatever"
Cohesion: 0.17
Nodes (11): 1. Open the Piece Editor, 2. Open Transcriber, 3. Upload Audio File, 4. Transcribe, 5. Review & Publish, Audio Transcription Guide — Thoughts Whatever, Cost Reference, Environment Variable Setup (+3 more)

### Community 47 - "Button"
Cohesion: 0.05
Nodes (44): lucide-react, ActivityFeedPage(), EditorialIntelligencePage(), AdminDashboardError(), DataExportCenterPage(), fetchHistory(), triggerExport(), ExportJobItem (+36 more)

### Community 48 - "logo.tsx"
Cohesion: 0.09
Nodes (24): NewPieceLoading(), ForgotPasswordForm(), onSubmit(), AdminForgotPasswordPage(), metadata, LoginChrome(), AdminLoginPage(), metadata (+16 more)

### Community 49 - "bengali.ts"
Cohesion: 0.17
Nodes (13): AdminPiecesPage(), dynamic, KINDS, metadata, Search, STATUSES, Chip(), href() (+5 more)

### Community 50 - "next"
Cohesion: 0.07
Nodes (18): createJestConfig, customJestConfig, nextJest, next, AuditLogPage(), dynamic, metadata, dynamic (+10 more)

### Community 51 - "3. Core Features & Functional Requirements"
Cohesion: 0.18
Nodes (10): 1. Executive Summary, 2. Target Audience, 3.1 Content Management & Editorial Engine, 3.2 Immersive Reader Experience, 3.3 Analytics & Intelligence, 3.4 Series & Multi-Part Documentaries, 3.5 Newsletter & SEO Optimization, 3. Core Features & Functional Requirements (+2 more)

### Community 52 - "publish/route.ts"
Cohesion: 0.24
Nodes (7): dynamic, GET(), maxDuration, publishDuePieces(), mockFindMany, mockRevalidate, mockUpdateMany

### Community 53 - "command-palette.tsx"
Cohesion: 0.11
Nodes (19): EMPTY_RESULTS, PAGE_FUSE, PaletteItem, RecordResults, SearchResultItem, ICONS, ADMIN_NAV_ITEMS, ADMIN_QUICK_ACTION_HREFS (+11 more)

### Community 54 - "System Design and Scaling Plan"
Cohesion: 0.14
Nodes (13): 1. What this system is, 2. Current architecture, 3. Limits, in the order they will hurt, 4. Target design, 5. Roadmap, 6. Numbers to watch, 7. Scope of this review, Already strong (keep these) (+5 more)

### Community 55 - "settings/page.tsx"
Cohesion: 0.47
Nodes (4): AdminSettingsPage(), dynamic, metadata, SettingsChrome()

### Community 56 - "requirePermission"
Cohesion: 0.07
Nodes (48): GET(), dynamic, POST(), DELETE(), GET(), PUT(), RouteProps, DELETE() (+40 more)

### Community 57 - "Thoughts.Whatever performance investigation — 2026-09-27"
Cohesion: 0.22
Nodes (8): Architecture and request path, Changes and validation, Cross-page findings, Executive summary, Raw measurements, Remaining limits and next production checks, Reproduction and stage evidence, Thoughts.Whatever performance investigation — 2026-09-27

### Community 58 - "react-hot-toast"
Cohesion: 0.08
Nodes (47): react-hot-toast, AdvancedAnalyticsPage(), AnalyticsData, ContentHealthPage(), Issue, PieceReport, EngagementData, EngagementIntelligencePage() (+39 more)

### Community 59 - "banglaToEnglish"
Cohesion: 0.11
Nodes (48): isDryRun, isVerbose, log(), main(), migrateAuthors(), migratePieces(), migrateRelatedRecords(), migrateSeries() (+40 more)

### Community 60 - "event/route.ts"
Cohesion: 0.10
Nodes (24): 1. High-Level Architecture Diagram, 2.1 Public Reader Page Request Flow, 2.2 Dynamic Quote Card Generation Flow, 2. Component Interaction & Flow Patterns, System Architecture Document — Thoughts Whatever, ALLOWED_EVENT_TYPES, POST(), WORK_EVENTS (+16 more)

### Community 61 - "attention/page.tsx"
Cohesion: 0.13
Nodes (30): 4.3 Units, AttentionPage(), Block, formatSec(), heatStyle(), PeriodPicker(), PERIODS, PieceReport (+22 more)

### Community 62 - "Thoughts Whatever SEO audit"
Cohesion: 0.22
Nodes (8): Content and structured data, Crawl and indexing signals, Fixes in priority order, Follow-up from the full December audit, Local remediation, Performance and Search Console, Sources, Thoughts Whatever SEO audit

### Community 63 - "Cover Image Payload Fix — Implementation Plan"
Cohesion: 0.22
Nodes (7): Cover Image Payload Fix — Implementation Plan, Global Constraints, Out of Scope, Master Prompt — Cover Image Payload Fix, Task summary, The prompt, Rollback

### Community 64 - "performance-reference.ts"
Cohesion: 0.10
Nodes (13): candidate, db, events, main(), measure(), newStats(), oldStats(), original (+5 more)

### Community 65 - "Thoughts Whatever Website Audit and Repair Master Plan"
Cohesion: 0.22
Nodes (8): Completion criteria, Priorities and evidence, Thoughts Whatever Website Audit and Repair Master Plan, Wave 0 — Establish the baseline, Wave 1 — Shared public UI and discovery, Wave 2 — Articles, Reference and media, Wave 3 — Editorial workflows, data, and access, Wave 4 — Performance, accessibility, and release

### Community 66 - "guard"
Cohesion: 0.23
Nodes (25): DELETE(), PUT(), runtime, POST(), runtime, GET(), DELETE(), PUT() (+17 more)

### Community 67 - "useEditorRecovery"
Cohesion: 0.28
Nodes (4): original, Recovery, useEditorRecovery(), remove()

### Community 68 - "reset-password-route.test.ts"
Cohesion: 0.22
Nodes (8): mockAdminUserUpdate, mockAuditAuthAction, mockConsumeResetToken, mockPasswordResetTokenUpdate, mockRateLimit, mockRefreshTokenUpdateMany, mockTransaction, { POST }

### Community 69 - "seo-scanner.ts"
Cohesion: 0.11
Nodes (20): main(), main(), GET(), POST(), average(), buildResult(), CategoryScores, checkUrl() (+12 more)

### Community 70 - "Common Errors & Solutions"
Cohesion: 0.22
Nodes (8): "Audio file too large (must be under 25MB)", Common Errors & Solutions, "Groq rate limit reached", "Groq transcription service not configured", Still Having Issues?, Transcription Troubleshooting Guide, "Unsupported audio format", "Your session has expired. Please refresh the page and sign in again."

### Community 71 - "Authentication & Password Recovery Architecture — Thoughts Whatever"
Cohesion: 0.25
Nodes (7): 1. Overview & Security Invariants, 2. Remediation of Legacy Vulnerability, 3.1 Security Architecture, 3. Password Reset / Recovery System, 4. Endpoints & Routes, 5. Verification Commands, Authentication & Password Recovery Architecture — Thoughts Whatever

### Community 72 - "@testing-library/jest-dom"
Cohesion: 0.50
Nodes (3): React, @testing-library/jest-dom@^6.1.5, @testing-library/jest-dom

### Community 73 - "@jest/globals"
Cohesion: 0.07
Nodes (20): @jest/globals, { cardSelect }, Args, fetchMock, findFirstPiece, findFirstSeries, { GET }, Args (+12 more)

### Community 74 - "import-goddess-reference.ts"
Cohesion: 0.15
Nodes (9): Task 7: Backfill any remaining image dimensions with sharp, sharp, main(), probeImageSize(), checkpointPath, folder, prisma, optimizeImage() (+1 more)

### Community 75 - "admin-design-preview.tsx"
Cohesion: 0.21
Nodes (9): react-dom@^19.3.1, react-dom, css, fixtures, main(), out, router, AdminProviders() (+1 more)

### Community 76 - "prompts/[id]/page.tsx"
Cohesion: 0.18
Nodes (8): dynamic, metadata, PageProps, PromptDetailPage(), dynamic, metadata, NewPromptPage(), PromptForm()

### Community 77 - "seo-engine/layout.tsx"
Cohesion: 0.11
Nodes (17): metadata, SEOGrowthEngineLayout(), DashboardData, SEODashboardOverviewPage(), GrowthChartsProps, SEOGrowthCharts(), SEO_NAV_GROUPS, SEONavGroup (+9 more)

### Community 78 - "Transliteration Loop Engineering System"
Cohesion: 0.25
Nodes (7): Admin Interface, Architecture, Future Enhancements, Overview, Quick Reference, Summary, Transliteration Loop Engineering System

### Community 79 - "Brand Guidelines — Thoughts Whatever (t.w)"
Cohesion: 0.29
Nodes (6): Assets Directory: `/public/brand/`, Brand Guidelines — Thoughts Whatever (t.w), Logo System & Assets, Overview, React Component Usage, Theme & Color Rules

### Community 80 - "CLAUDE.md — Thoughts Whatever"
Cohesion: 0.22
Nodes (8): CLAUDE.md — Thoughts Whatever, Commands, Current state (as of 2026-12-25), Key folders, Knowledge graph: use it before searching files, Stack, System design, What it is

### Community 81 - "Admin production behavior"
Cohesion: 0.29
Nodes (5): Admin production behavior, Admin usability and request budget (2026-10-24), Audience reporting, Vercel request volume, Nightly publishing and maintenance

### Community 82 - "Thoughts Whatever"
Cohesion: 0.29
Nodes (6): Building, Environment, Publishing, Scripts, Setup, Thoughts Whatever

### Community 83 - "editorial-intelligence.ts"
Cohesion: 0.22
Nodes (8): ArticleLengthInsight, ContentGap, DAY_NAMES, EditorialIntelligenceData, PublishingTimeInsight, SeriesOpportunity, StalePieceInsight, TopicInsight

### Community 84 - "Rules Document — AI & Development Boundaries"
Cohesion: 0.29
Nodes (6): 1.1 Strict Bengali Typography Rules, 1.2 Library & Dependency Boundaries, 1. Core Principles & Coding Standards, 2. Error Handling & Stability Guidelines, 3. Security & Data Integrity Rules, Rules Document — AI & Development Boundaries

### Community 85 - "Input"
Cohesion: 0.10
Nodes (19): APIKeyItem, DeveloperAPICenterPage(), fetchData(), handleCreateKey(), handleCreateWebhook(), handleRevokeKey(), handleTestWebhook(), WebhookItem (+11 more)

### Community 86 - "validation.ts"
Cohesion: 0.09
Nodes (24): authorize(), GET(), POST(), badRequest(), flattenIssues(), optionalText, optionalUrl, PieceInput (+16 more)

### Community 87 - "audit.ts"
Cohesion: 0.09
Nodes (41): How it differs from Vercel, performDummyWork(), POST(), runtime, POST(), runtime, throwawayHash(), withRetry() (+33 more)

### Community 89 - "nav.ts"
Cohesion: 0.15
Nodes (18): dynamic, GET(), markdownHeaders, metadata, NotFound(), NavLabel(), SiteFooter(), SeriesNavigator() (+10 more)

### Community 90 - "login-security.test.ts"
Cohesion: 0.29
Nodes (6): Args, createMock, findUniqueMock, { POST }, updateMock, upsertMock

### Community 91 - "Files & Locations"
Cohesion: 0.29
Nodes (7): Admin Interface, Core System, Documentation, Files & Locations, React Components, Scripts, Tests

### Community 92 - "edge-cache.mjs"
Cohesion: 0.24
Nodes (7): edgeCacheKey(), FILTERED_PAGES, isPage(), isPageRequest(), isStorable(), worker, key()

### Community 93 - "Design System & Aesthetics — Thoughts Whatever"
Cohesion: 0.33
Nodes (5): 1. Color Palettes & Reading Themes, 2. Typography Scale & Fonts, 3. Visual Components & Polish, Design System & Aesthetics — Thoughts Whatever, Typography Rules

### Community 94 - "tailwindcss"
Cohesion: 0.33
Nodes (5): tailwindcss-animate@^1.0.7, tailwindcss@^3.4.17, tailwindcss, tailwindcss-animate, config

### Community 95 - "admin-header-chrome.tsx"
Cohesion: 0.24
Nodes (4): AdminHeaderActions(), ViewSiteLink(), NotificationBell(), AdminThemeToggle()

### Community 96 - "ref_path"
Cohesion: 0.07
Nodes (24): archiver@^8.0.0, archiver, prisma, prisma, prisma, autoSavePrompts(), categorizePrompt(), ExtractedPrompt (+16 more)

### Community 97 - "admin-pieces.ts"
Cohesion: 0.14
Nodes (14): meghnad1Body, meghnad2Body, meghnad3Body, meghnad4Body, meghnad5Body, meghnad6Body, createPiece(), publicationState() (+6 more)

### Community 98 - "Usage Examples"
Cohesion: 0.33
Nodes (6): 1. Core Transliteration Functions, 2. React Hooks, 3. React Components, 4. SEO Metadata, 5. Database (Automatic), Usage Examples

### Community 99 - "Key Features"
Cohesion: 0.33
Nodes (6): 🎨 Admin Interface, 🔄 Automatic Loop, 🧪 Fully Tested, Key Features, 🌐 Multi-Layer Coverage, 🎯 SEO Optimized

### Community 100 - "auth.ts"
Cohesion: 0.09
Nodes (23): main(), POST(), runtime, POST(), runtime, AccessTokenPayload, adminCache, AuthenticatedAdmin (+15 more)

### Community 101 - "Master Prompt — Admin Password Reset"
Cohesion: 0.40
Nodes (4): Master Prompt — Admin Password Reset, Task summary, The prompt, What was verified while writing this

### Community 102 - "Performance investigation plan"
Cohesion: 0.40
Nodes (4): Execution notes, Performance investigation plan, Review focus, Tasks

### Community 103 - "eslint.config.mjs"
Cohesion: 0.40
Nodes (4): compilerRules, config, eslint-config-next@^16.5.3, eslint-config-next

### Community 104 - "system/notifications.ts"
Cohesion: 0.36
Nodes (7): BackupManifest, BackupResult, MaintenanceReport, notifyBackupComplete(), notifyMaintenanceComplete(), sendNotificationEmail(), initScheduler()

### Community 105 - "bcryptjs"
Cohesion: 0.40
Nodes (3): bcryptjs@^3.0.2, bcryptjs, prisma

### Community 106 - "Complete Routes Intelligence — Thoughts Whatever"
Cohesion: 0.40
Nodes (4): 1. Public Web Routes, 2. Admin Dashboard Protected Routes, 3. Server API Routes (`/api`), Complete Routes Intelligence — Thoughts Whatever

### Community 107 - "bookmarks-provider.tsx"
Cohesion: 0.22
Nodes (6): Bookmark, BookmarksContext, BookmarksProvider(), Ctx, read(), write()

### Community 108 - "Setup & Installation"
Cohesion: 0.40
Nodes (5): 1. Already Installed ✅, 2. Environment Variables, 3. Migrate Existing Data, 4. Install Test Dependencies (Optional), Setup & Installation

### Community 109 - "How It Works"
Cohesion: 0.40
Nodes (5): How It Works, Layer 1: Database (Prisma Middleware), Layer 2: URL (Next.js Middleware), Layer 3: SEO (Metadata Generation), Layer 4: UI (React Hooks)

### Community 110 - "Admin design audit and repair — 2026-10-24"
Cohesion: 0.50
Nodes (3): Admin design audit and repair — 2026-10-24, Findings, Verification and limits

### Community 111 - "Public website quality cleanup"
Cohesion: 0.50
Nodes (3): Changes, Public website quality cleanup, Verification

### Community 112 - "SCREENSHOT_ISSUES.md"
Cohesion: 0.50
Nodes (3): Overview, Resolution in Multi-Stage Readiness Engine, Route Resolution Status

### Community 113 - "Commands"
Cohesion: 0.50
Nodes (4): Commands, Development, Migration, Testing

### Community 114 - "revisions/route.ts"
Cohesion: 0.11
Nodes (31): GET(), POST(), RouteProps, DELETE(), PUT(), RouteProps, runtime, POST() (+23 more)

### Community 115 - "Migration Script Details"
Cohesion: 0.50
Nodes (4): Example Output, Migration Script Details, Safety Features, What It Migrates

### Community 116 - "Troubleshooting"
Cohesion: 0.50
Nodes (4): Issue: Tests failing, Issue: Transliteration not working, Issue: URLs not redirecting, Troubleshooting

### Community 122 - "Configuration"
Cohesion: 0.67
Nodes (3): Add New Transliteration Rules, Configuration, Disable Auto-Transliteration (If Needed)

### Community 123 - "Support & Maintenance"
Cohesion: 0.67
Nodes (3): Adding New Words, Support & Maintenance, Updating Middleware

### Community 124 - "Performance"
Cohesion: 0.67
Nodes (3): Benchmarks, Caching, Performance

### Community 125 - "Best Practices"
Cohesion: 0.67
Nodes (3): Best Practices, ✅ DO:, ❌ DON'T:

### Community 128 - "recommendations/route.ts"
Cohesion: 0.38
Nodes (8): dynamic, GET(), POST(), createAuditLog, computeRecommendationsForPiece(), getRecommendationsList(), RecommendationItem, recomputeAllRecommendations()

### Community 137 - "toBengaliNumber"
Cohesion: 0.17
Nodes (14): SubscribersPage(), SubscriberRow, SubscribersClient(), BookmarksClient(), BookmarksPage(), metadata, formatNumber(), format() (+6 more)

### Community 138 - "websites.ts"
Cohesion: 0.10
Nodes (27): zod, prisma, runDataIntegrityAudit(), PATCH(), updateIssueSchema, GET(), POST(), GET() (+19 more)

### Community 149 - "mini-player.tsx"
Cohesion: 0.28
Nodes (11): MiniPlayer(), NarrationButton(), AudioContext, AudioProvider(), PLAYBACK_RATES, Track, useAudio(), AppProviders() (+3 more)

### Community 150 - "site-header.tsx"
Cohesion: 0.20
Nodes (9): LanguageToggle(), SiteHeader(), useBookmarks(), useReading(), ArticleLeftSidebar(), ArticleLeftSidebarProps, BookmarkButton(), ReadingSettingsButton() (+1 more)

### Community 151 - "Cloudflare Workers migration"
Cohesion: 0.25
Nodes (7): Automatic deploys, Cloudflare Workers migration, Commands, Decisions from the upgrade, Domain, Setup, Status

### Community 152 - "automation/route.ts"
Cohesion: 0.19
Nodes (12): dynamic, GET(), maxDuration, POST(), runtime, dynamic, GET(), runtime (+4 more)

### Community 153 - "[token]/page.tsx"
Cohesion: 0.19
Nodes (13): 2.1 `Piece` (Central Content Entity), dynamic, metadata, PreviewPageProps, StagingPreviewPage(), countBengaliWords(), readingMinutes(), ArticleHealthIssue (+5 more)

### Community 154 - "migrate-to-cloudinary.ts"
Cohesion: 0.38
Nodes (6): Task 6: Migrate the stored covers to Cloudinary, DRY_RUN, run(), Uploaded, uploadToCloudinary(), verify()

### Community 155 - "posthog-client.ts"
Cohesion: 0.39
Nodes (6): posthog-js@^1.467.5, posthog-js, PostHogPageViewTracker(), PostHogPageViewTrackerContent(), PostHogProvider(), initPostHog()

### Community 156 - "pieces/[id]/page.tsx"
Cohesion: 0.18
Nodes (12): getEditorOptions(), dynamic, EditPiecePage(), PageProps, dynamic, KINDS, metadata, NewPiecePage() (+4 more)

### Community 157 - "format.ts"
Cohesion: 0.20
Nodes (13): LocalDate(), AuthorRef, PieceEyebrow(), PieceMeta(), TagList(), TagRef, formatBengaliWeekday(), toBanglaDate() (+5 more)

### Community 158 - "subscribers/route.ts"
Cohesion: 0.50
Nodes (4): RFC-4180, csvCell(), GET(), runtime

### Community 160 - "env"
Cohesion: 0.15
Nodes (14): env, AUTH_SECRET, DATABASE_URL, DIRECT_URL, NEXT_PUBLIC_INSTAGRAM, NEXT_PUBLIC_POSTHOG_HOST, NEXT_PUBLIC_POSTHOG_KEY, NEXT_PUBLIC_SITE_NAME (+6 more)

### Community 161 - "CommandPalette"
Cohesion: 0.28
Nodes (6): metadata, ToolsPage(), CommandPalette(), PaletteItemIcon(), NavIcon(), ADMIN_TOOL_GROUPS

### Community 164 - "Changes — 6 Dec 2026"
Cohesion: 0.17
Nodes (11): Changes — 6 Dec 2026, Deploy, Fixed, Font errors, Important: this folder is newer than the live site, New, Round 2 — admin UI clean-up and Workflow speed, Round 3 — public website fonts and UI (+3 more)

### Community 165 - "transcription-engine.ts"
Cohesion: 0.10
Nodes (32): groq-sdk@^1.5.0, groq-sdk, GET(), runtime, errorResponse(), maxDuration, POST(), runtime (+24 more)

### Community 166 - "2. Entity Model Definitions"
Cohesion: 0.17
Nodes (11): 1. Database Connection & Technology, 2.2 `Series` (Multi-part Collections), 2.3 `Author` (Literary Figure Hub), 2.5 `Source` (Citations), 2.6 `TimelineEvent` (Chronology), 2.7 `AnalyticsEvent` (Telemetry), 2.8 `Subscriber` (Newsletter), 2.9 `AdminUser` (Admin Security) (+3 more)

### Community 167 - "full_e2e"
Cohesion: 0.18
Nodes (11): default, description, type, full_e2e, on, pull_request, push, workflow_dispatch (+3 more)

### Community 168 - "admin-layout-client.tsx"
Cohesion: 0.29
Nodes (7): AdminLayout(), metadata, AdminHeaderBrand(), AdminLayoutClient(), AdminLayoutClientProps, LogoutButton(), useBodyScrollLock()

### Community 169 - "[slug]/route.ts"
Cohesion: 0.29
Nodes (10): decodeSlug(), findCover(), GET(), MISS, proxyRemote(), UPSTREAM_FAIL, CoverResolution, isSelfReference() (+2 more)

### Community 170 - "goals/route.ts"
Cohesion: 0.29
Nodes (7): dynamic, GoalsPage(), metadata, DELETE(), GET(), POST(), getGoalsWithProgress()

### Community 171 - "reference-refresh.test.ts"
Cohesion: 0.20
Nodes (7): body, cases, edition, mockPrisma, props, revalidatePath, work

### Community 172 - "absoluteUrl"
Cohesion: 0.16
Nodes (19): AboutPage(), metadata, AuthorPage(), decodeSlug(), generateMetadata(), revalidate, RouteProps, ContactPage() (+11 more)

### Community 173 - "archive/page.tsx"
Cohesion: 0.12
Nodes (19): RFC-9309, GET(), POST(), ArchivePage(), ArchivePageProps, buildHref(), Chip(), Filters (+11 more)

### Community 174 - "verify"
Cohesion: 0.22
Nodes (8): jobs, verify, name, permissions, contents, name, runs-on, timeout-minutes

### Community 175 - "bengali.ts"
Cohesion: 0.18
Nodes (17): fuse.js@^7.1.0, fuse.js, metadata, SearchPage(), FilterPill(), KINDS, SearchClient(), SearchDialog() (+9 more)

### Community 176 - "steps"
Cohesion: 0.28
Nodes (9): steps, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, env, if, name, run, uses (+1 more)

### Community 177 - "postgres"
Cohesion: 0.22
Nodes (9): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres (+1 more)

### Community 178 - "jobs/page.tsx"
Cohesion: 0.28
Nodes (7): dynamic, JobsPage(), metadata, dynamic, GET(), POST(), getJobsWithRuns()

### Community 179 - "cron/backup/route.ts"
Cohesion: 0.28
Nodes (7): dynamic, GET(), maxDuration, createBackup, notify, run(), updateJob

### Community 180 - "blog/[slug]/page.tsx"
Cohesion: 0.10
Nodes (37): 2026-08-16 — Cover image payload fix, Cloudinary migration: run 2026-08-16, Not done: a dedicated backend, Production, on the pre-fix build with migrated data, `public/rss.xml` shadows the dynamic feed, The endpoint after the migration, generateStaticParams(), BlogPiecePage() (+29 more)

### Community 181 - "Implementation Roadmap & Phases — Thoughts Whatever"
Cohesion: 0.25
Nodes (7): Implementation Roadmap & Phases — Thoughts Whatever, Phase 1: Foundation, Design System & Database (Completed ✅), Phase 2: Public Reader Experience & Core Layouts (Completed ✅), Phase 3: Admin CMS & Content Management (Completed ✅), Phase 4: Analytics Engine & Dashboard (Completed ✅), Phase 5: Series Manager, Settings & Bulk Import (Completed ✅), Phase 6: Accessibility, SEO & Production Polish (Completed ✅)

### Community 182 - "cleanup/route.ts"
Cohesion: 0.32
Nodes (6): dynamic, GET(), maxDuration, mockDeleteEvents, mockDeleteTokens, run()

### Community 183 - "piece-editor-types.ts"
Cohesion: 0.32
Nodes (5): PieceEditorFormState, SourceInput, TimelineInput, PieceSourcesEditor(), PieceTimelineEditor()

### Community 184 - "with"
Cohesion: 0.29
Nodes (7): with, cache, if-no-files-found, name, node-version-file, path, retention-days

### Community 187 - "widgets/route.ts"
Cohesion: 0.40
Nodes (4): GET(), POST(), DashboardWidgetConfig, DEFAULT_ADMIN_WIDGETS

### Community 188 - "cover-image.tsx"
Cohesion: 0.50
Nodes (4): CoverImage(), FillImage(), CoverImageFrameProps, CoverOwner

### Community 190 - "react"
Cohesion: 0.07
Nodes (12): react, SystemMonitoringPage(), AudiencePulse(), Snapshot, AuditLogItem, NotificationItem, PromptCard(), PromptCardProps (+4 more)

### Community 197 - "bangla-sahityer-timeline/page.tsx"
Cohesion: 0.30
Nodes (9): BanglaSahityerTimelinePage(), metadata, revalidate, TimelineInteractive(), CATEGORIES, TIMELINE_DATA, TIMELINE_ERAS, TIMELINE_FAQS (+1 more)

### Community 199 - "images.ts"
Cohesion: 0.11
Nodes (28): RFC-822, File Structure, Task 1: Cover resolver + universal cover endpoint, Task 2: `coverSrc` never hands a data URI to the render tree, Task 4: RSS feed stops emitting data URIs, Task 5: Upload route fails loudly instead of persisting a blob, Task 8: Surface query failures and stop over-prefetching, Task 9: Verify against production and record the numbers (+20 more)

### Community 200 - "seo.tsx"
Cohesion: 0.14
Nodes (23): Two blob columns, not one, decodeSlug(), generateMetadata(), revalidate, RouteProps, SeriesPage(), SeriesTracker(), SeriesTrackerProps (+15 more)

### Community 202 - "pieces.ts"
Cohesion: 0.10
Nodes (25): RFC-3986, Task 3: Stop pulling blob columns out of Postgres, generateStaticParams(), dynamic, pieceUrl(), sitemap(), url(), authorSelect (+17 more)

### Community 207 - "language-provider.tsx"
Cohesion: 0.07
Nodes (24): LetterConfirmClient(), LetterConfirmPage(), metadata, CODES, State, AdminNav(), ITEMS, SectionError() (+16 more)

### Community 224 - "confirmToast"
Cohesion: 0.11
Nodes (18): PieceRevisionHistoryPage(), handleRestore(), Revision, ActiveSession, SecurityAudit, SecurityCenterPage(), fetchSecurity(), revokeAllSessions() (+10 more)

### Community 228 - "useTranslation"
Cohesion: 0.09
Nodes (29): AdminHomePage(), DashboardDataFetcher(), dynamic, metadata, AnalyticsDashboard(), AnalyticsDashboardProps, AnalyticsData, AnalyticsSkeleton() (+21 more)

### Community 239 - "app/page.tsx"
Cohesion: 0.11
Nodes (38): DEFAULT_FACETS, HomePage(), metadata, revalidate, ArchiveTeaser(), AuthorEntry, Authors(), Categories() (+30 more)

### Community 274 - "progress-provider.tsx"
Cohesion: 0.13
Nodes (12): Ctx, EMPTY, isEntry(), ProgressContext, ProgressEntry, ProgressInput, ProgressProvider(), read() (+4 more)

### Community 279 - "reading-provider.tsx"
Cohesion: 0.12
Nodes (15): Ctx, LEADING_RANGE, READING_DEFAULTS, ReadingContext, ReadingSettings, SIZE_RANGE, Theme, LanguageToggle() (+7 more)

### Community 282 - "activity/page.tsx"
Cohesion: 0.33
Nodes (6): ActivityItem, ActivityPage(), dynamic, metadata, GET(), getActivityPage()

### Community 283 - "markdown.ts"
Cohesion: 0.18
Nodes (15): ArticleSignature(), ArticleSignatureProps, baseComponents, Components, leadComponents, Prose(), extractHeadings(), extractPullQuotes() (+7 more)

### Community 354 - "pipeline.ts"
Cohesion: 0.12
Nodes (36): main(), pruneOldR2Backups(), cleanupOrphans(), clearCaches(), clearTempFiles(), detectBrokenLinks(), verifyContentIntegrity(), auditPerformance() (+28 more)

### Community 389 - "bengaliSlug"
Cohesion: 0.13
Nodes (14): 1. System Module Dependency Graph, 2. Core System Files (Do Not Modify Lightly), 3. High Impact Risk Areas, Dependency Graph & Code Importance Analysis — Thoughts Whatever, AUTHORS, main(), PIECES, prisma (+6 more)

### Community 408 - "content-graph/page.tsx"
Cohesion: 0.23
Nodes (5): ContentGraphPage(), SimNode, ContentGraphData, GraphLink, GraphNode

### Community 460 - "mailer.ts"
Cohesion: 0.15
Nodes (15): nodemailer@^9.0.4, nodemailer, POST(), runtime, sendConfirmation, subscriber, letterConfirmationUrl(), getTransporter() (+7 more)

### Community 490 - "notifications/route.ts"
Cohesion: 0.18
Nodes (15): NotificationItem, dynamic, metadata, NotificationsRoute(), DELETE(), GET(), PUT(), createNotification() (+7 more)

### Community 566 - "nightly-backup-restore.test.ts"
Cohesion: 0.12
Nodes (19): main(), backupDatabase(), ARCHIVE_ONLY_TABLES, BACKUP_TABLES, Delegate, delegate(), edition, Links (+11 more)

### Community 579 - "maintenance/orchestrator.ts"
Cohesion: 0.17
Nodes (16): manageCache(), optimizeDatabase(), checkDisk(), ARCHIVE_DIR, LOGS_DIR, manageLogs(), runMaintenance(), analyzePerformance() (+8 more)

### Community 606 - "AudioTranscribe"
Cohesion: 0.20
Nodes (6): AudioTranscribe(), handleReset(), handleTranscribe(), stopProgressTimer(), getErrorDetails(), TRANSCRIPTION_ERRORS

### Community 617 - "cn"
Cohesion: 0.07
Nodes (66): class-variance-authority, THEMES, UiSmokePage(), Goal, GoalsKPITrackingPage(), fetchGoals(), handleCreateGoal(), handleDeleteGoal() (+58 more)

## Knowledge Gaps
- **5 isolated node(s):** `RFC-4180`, `RFC-822`, `RFC-3986`, `RFC-9309`, `RFC-7231`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1563 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **38 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `useLanguage`, `article-view.tsx`, `editorial-image.tsx`, `process-content.ts`, `package.json`, `dependencies`, `T`, `ref_node_fs`, `admin-layout-client.tsx`, `letter-confirmation.ts`, `prisma.ts`, `requireAdmin`, `bengali.ts`, `app/layout.tsx`, `analytics.ts`, `media/page.tsx`, `piece-editor.tsx`, `Button`, `logo.tsx`, `bengali.ts`, `publish/route.ts`, `command-palette.tsx`, `requirePermission`, `react-hot-toast`, `banglaToEnglish`, `event/route.ts`, `attention/page.tsx`, `guard`, `seo-scanner.ts`, `admin-design-preview.tsx`, `prompts/[id]/page.tsx`, `seo-engine/layout.tsx`, `Input`, `validation.ts`, `audit.ts`, `nav.ts`, `admin-header-chrome.tsx`, `ref_path`, `auth.ts`, `revisions/route.ts`, `recommendations/route.ts`, `toBengaliNumber`, `websites.ts`, `mini-player.tsx`, `site-header.tsx`, `automation/route.ts`, `[token]/page.tsx`, `posthog-client.ts`, `pieces/[id]/page.tsx`, `format.ts`, `CommandPalette`, `unauthorized/page.tsx`, `transcription-engine.ts`, `admin-layout-client.tsx`, `goals/route.ts`, `absoluteUrl`, `archive/page.tsx`, `bengali.ts`, `jobs/page.tsx`, `cron/backup/route.ts`, `blog/[slug]/page.tsx`, `cleanup/route.ts`, `widgets/route.ts`, `cover-image.tsx`, `react`, `bangla-sahityer-timeline/page.tsx`, `images.ts`, `seo.tsx`, `pieces.ts`, `language-provider.tsx`, `confirmToast`, `useTranslation`, `app/page.tsx`, `activity/page.tsx`, `content-graph/page.tsx`, `mailer.ts`, `notifications/route.ts`, `cn`?**
  _High betweenness centrality (0.189) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `cn()` (e.g. with `Verification and limits` and `Global Constraints`) actually correct?**
  _`cn()` has 4 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-4180`, `RFC-822`, `RFC-3986` to the rest of the system?**
  _5 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `docs-assembler.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08823529411764706 - nodes in this community are weakly interconnected._
- **Why does `prisma` connect `prisma.ts` to `@prisma/client`, `backup/engine.ts`, `process-content.ts`, `perf-after-benchmark.ts`, `letter-confirmation.ts`, `requireAdmin`, `bengali.ts`, `analytics.ts`, `Button`, `bengali.ts`, `next`, `publish/route.ts`, `settings/page.tsx`, `requirePermission`, `event/route.ts`, `attention/page.tsx`, `performance-reference.ts`, `guard`, `seo-scanner.ts`, `import-goddess-reference.ts`, `prompts/[id]/page.tsx`, `editorial-intelligence.ts`, `validation.ts`, `audit.ts`, `nav.ts`, `ref_path`, `admin-pieces.ts`, `auth.ts`, `revisions/route.ts`, `recommendations/route.ts`, `websites.ts`, `automation/route.ts`, `[token]/page.tsx`, `migrate-to-cloudinary.ts`, `pieces/[id]/page.tsx`, `subscribers/route.ts`, `[slug]/route.ts`, `goals/route.ts`, `absoluteUrl`, `archive/page.tsx`, `jobs/page.tsx`, `cron/backup/route.ts`, `widgets/route.ts`, `images.ts`, `pieces.ts`, `useTranslation`, `activity/page.tsx`, `pipeline.ts`, `content-graph/page.tsx`, `mailer.ts`, `notifications/route.ts`, `nightly-backup-restore.test.ts`, `maintenance/orchestrator.ts`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `requireAdmin()` (e.g. with `Architecture and request path` and `8. Backend Architecture & Authentication Flow`) actually correct?**
  _`requireAdmin()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `article-view.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.13793103448275862 - nodes in this community are weakly interconnected._