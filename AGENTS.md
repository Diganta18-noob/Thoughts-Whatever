# Project Agent Guidelines — Thoughts Whatever

## Auto Prompt & Debug Tracking
1. **Prompt Logging (Antigravity sessions only)**: User instructions and debug directives are saved to the PostgreSQL `PromptLog` table. Other tools, including Claude Code, skip this.
2. **Automated Sync Tooling**: `npm run save-prompts` reads Antigravity transcripts and writes them to the database in `.env`. `npm run export-prompts` writes the saved prompts to `PROMPT_HISTORY.md` in the project root.
3. **Documentation Integrity**: Maintain `docs/` references whenever altering data models, build processes, or performance configurations.
