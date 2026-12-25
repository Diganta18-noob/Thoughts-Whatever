# CLAUDE.md — Thoughts Whatever

**Read `AGENTS.md` first.** Its rules apply here: log prompts and debug notes in `docs/PROMPT_HISTORY.md`, sync them with `npm run save-prompts` (this writes to the Postgres `PromptLog` table), and update `docs/` whenever you change data models, the build, or performance config.

## What it is
This is a publishing site for Bengali literature and documentary pieces. Each Instagram reel has a full written piece here. The UI is in English and the content is in Bengali. Public routes are `/`, `/writing`, `/blog`, `/documentary`, `/series`, `/authors`, `/archive`, `/search` (Bengali-aware, fuse.js), `/bookmarks` and `/reference`. `/admin` is a single-account editor; all content is written there, not in files.

## Stack
- Next.js (App Router), React, TypeScript, Tailwind, Radix UI, framer-motion
- Prisma + PostgreSQL (`prisma/`)
- Cloudinary and S3 for media
- PostHog for analytics
- Groq and OpenAI SDKs for automation and transcription
- JWT/bcrypt admin auth
- Jest for unit tests, Playwright for e2e (`e2e/`)
- Deployed on Cloudflare Workers (`wrangler.jsonc`, `docs/CLOUDFLARE_MIGRATION.md`)

## Commands
- Setup: `npm install`, copy `.env.example` to `.env`, then `npm run db:push`, `npm run db:seed`, and `npm run admin:hash -- email "pw" "name"`
- `npm run dev` / `npm run build` / `npm run start`
- `npm run lint`, `npm run typecheck`
- `npm test` (Jest), `npm run test:e2e` (Playwright)
- Database: `db:push`, `db:migrate`, `db:studio`, `db:check`
- Content scripts: `content:process`, `publish`, `repair:danda`, `migrate:transliteration`

## Key folders
- `src/app/`: routes, plus `api/` and `admin/(dashboard)/`
- `src/components/`, `src/lib/`, `src/contexts/`, `src/middleware.ts`
- `prisma/`: schema and seed
- `scripts/`: tsx maintenance and automation scripts
- `docs/`: architecture, operations and QA docs. Also see the root `Architecture.md`, `PRD.md`, `Design.md`, `Rules.md`, `api-map.md`, `database-map.md` and `routes.md`
- `graphify-out/`: knowledge graph (tracked in git, although `.gitignore` lists it)
- `Content/`, `Reference/`, `Voice/`, `Thumnail/`: source material, not code

## Knowledge graph: use it before searching files
- `graphify query "<question>"` for how a feature spans files
- `graphify def|callers|callees|importers|tests NAME`, `graphify outline FILE` for precise lookups
- Run `graphify update .` after code changes (free, no LLM). `.graphifyignore` keeps media and temp files out.
- `graphify-out/GRAPH_REPORT.md` lists the most connected abstractions

## System design
`docs/SYSTEM_DESIGN.md` holds the architecture, scaling limits, rules and roadmap. Read it before changing caching, data models, hosting or public queries.

## Current state (as of 2026-12-25)
- The site is live on Cloudflare Workers, as the Worker `thoughts-whatever-probe` (see `wrangler.jsonc`). Fetch `origin/main` before analysing code: local branches have fallen behind it.
- Open: live testing of admin, uploads, email and scheduled publishing (`docs/CLOUDFLARE_MIGRATION.md`, step 4).
- Next step: Phase 0 of the roadmap in `docs/SYSTEM_DESIGN.md`.
