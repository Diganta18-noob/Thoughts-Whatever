# SEO

The working record for search and AI visibility. The SEO agent reads this first and updates it after each run. The December 6 audit is in `SEO_AUDIT_2026-12-06.md`.

## Running it

- **Agent:** ask Claude Code to "use the seo-agent to audit the site". Its instructions are in `.claude/agents/seo-agent.md`.
- **Crawler:** `npm run seo:crawl` checks every sitemap page on the live site. Add `-- http://localhost:3000` for a local server. It is read-only and exits 1 on errors.

## Tools

| Tool | Setup |
|---|---|
| [claude-seo](https://github.com/AgriciDaniel/claude-seo) 3.0.1 | Plugin, installed for this project on this computer only. Elsewhere: `claude plugin marketplace add AgriciDaniel/claude-seo`, then `claude plugin install claude-seo@agricidaniel-claude-seo --scope local` |
| [geo-seo-claude](https://github.com/zubair-trabzada/geo-seo-claude) at `989cae0` | Five AI-search skills copied to `.claude/skills/geo-*`. The sales, reporting and duplicate SEO skills were left out |
| [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp) 1.17.0 | In `.mcp.json`, written for Windows. Usage statistics are off |
| [Search Console MCP](https://github.com/AminForou/mcp-gsc) 0.6.0 | Not connected yet, see below |

### Connecting Search Console

1. In Google Cloud Console, create a project and enable the Search Console API.
2. Create an OAuth client ID of type "Desktop app" and save its JSON file outside this repository.
3. Run this with the real path to the file, then restart Claude Code. The first use opens a Google sign-in.

```powershell
claude mcp add search-console --scope local -e GSC_OAUTH_CLIENT_SECRETS_FILE="C:\path\to\client_secrets.json" -- uvx mcp-search-console@0.6.0
```

## Crawl results

| Date | Target | Pages | Errors | Warnings |
|---|---|---|---|---|
| 2026-12-26 | Live, before the changes below | 78 | 66 | 4 |
| 2026-12-26 | Local, with the changes | 78 | 0 | 1 |

The local run does not check the old Vercel address, which is one of the 66.

## Changed on 2026-12-26 (not deployed)

- 37 pieces described themselves to Google with generated text such as "Read X - part of X on Thoughts Whatever." `seo-description.ts` recognises it, and the piece's own opening is used instead. The admin SEO scanner now flags both patterns.
- Section, author, contact and privacy pages have a share image and are shared under their own address.
- The "Next Episode" card shows the next piece in the same series and is hidden on the last one. It showed an unrelated piece, sometimes under `/rachana/...`, which does not exist. The list below the article is now headed as related reading, without made-up episode numbers.
- Markdown requests get the page they asked for. On Cloudflare the `?path=` added by the rewrite was lost, so every page returned the homepage. The page is now part of the address: `/api/markdown-negotiate/:section/:slug`. Accept headers that list `text/markdown` first and HTML second also work.
- Public routes have no `loading.tsx`. With one, the raw HTML had only a skeleton inside `<main>` and the article after it, in a hidden block that needs scripts. Do not add them back; `markdown-route.test.ts` checks this.
- `/authors` is linked from the footer and menu, and author breadcrumbs lead to it.
- Writing, documentary, series and author lists have collection and breadcrumb markup.
- 13 author profiles link to their Wikidata and Wikipedia entries.
- The timeline's share image is a PNG. `llms.txt` lists the Reference Library.

## Open

- **Old Vercel copy.** `thoughts-whatever.vercel.app` still serves the site with `localhost:3000` as its canonical address. Redirect it to the live domain in Vercel, or delete the project.
- **Damaged English text.** 15 pieces have "l" replaced by "।", for example "know। edge". The repair script's dry run found 36 affected fields: 1 it can fix alone, 35 that need review in `danda-repair-report.txt`.
- **Two pages on কপালকুণ্ডলা** share a title and opening: `/writing/কপালকুণ্ডলা` and `/documentary/কপালকুন্ডলা`. Merge them or give each its own angle.
- **Descriptions.** The article openings are a fallback. A written description in `/admin` is better.
- **Related reading** picks the newest pieces that share an author or tag, so broad tags bring in loose matches.
- **Search Console** is not connected, so indexing, queries and clicks are unknown.
- **Contrast.** Lighthouse measured white on orange (`#e0703c`) buttons at 3.2:1; 4.5:1 is the minimum.

## Speed

Measured on 2026-12-26 with Chrome DevTools, mobile size, Slow 4G, 4x slower CPU. The browser had already loaded each page once, so a first visit is slower.

| Page | LCP | CLS |
|---|---|---|
| Home | 1.2 s | 0.00 |
| `/documentary/নীলদর্পণ-1` | 1.6 s | 0.00 |

Lighthouse on that article: SEO 100, accessibility 95, best practices 92. Google has no real-user data for these pages yet.
