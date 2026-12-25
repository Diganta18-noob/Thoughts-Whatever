# Auto Prompt Saver Rule

## Continuous Prompt Archival
- This applies to Antigravity sessions only: `npm run save-prompts` cannot read other tools' transcripts.
- Every master prompt, feature request, debug directive, and error resolution provided by the user must be automatically tracked and archived.
- Whenever completing a major task or on explicit sync, sync prompts to the database `PromptLog` table using `npm run save-prompts`. `npm run export-prompts` then writes them to `PROMPT_HISTORY.md` in the project root.
- Prompts are categorized into: `feature`, `design`, `bug`, `plan`, `question`, or `other`.
- The database table `PromptLog` is the source of truth. `docs/PROMPT_HISTORY.md` is a hand-kept log that no script updates.
