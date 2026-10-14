<!-- story: 12345 | ado-project: 3203784 | source: pasted-text (not fetched from ADO) | status: approved -->
# Plan: Engineer adoption of Agent Maestro (story 12345)

## Finding
The story is a working-practice story. No product behaviour in the app (Next.js, Cosmos/Mongo, media-server) has to change.
The criteria are met through a repeatable workflow plus team-visible documentation, not through runtime code.

## Constraints from the repo
- `AGENTS.md` and `CLAUDE.md` require propose-then-approve, backups before edits, and no unrelated fixes.
- Preserve the existing dirty files `docker-compose.yml` and `scripts/compose.mjs`. Do not touch or stage them.
- No `.github/` workflows, hooks installer, or `docs/` directory exist. None will be added.
- No `maestro.config.json` exists, so defaults apply.

## Steps (docs only, all new files)
1. Create `docs/agent-maestro.md`, a short usage guide covering:
   - Task types: research, analysis, documentation, troubleshooting (AC1, AC4).
   - How to run: `@maestro story-id: <id>`, or a pasted story when the ADO MCP is unavailable.
   - A validation checklist: read the plan, run `pnpm lint`, `pnpm test:coverage` and `pnpm build`, and review the diff before merge (AC2).
   - A "what to hand to Maestro" list of repetitive work, for example compose and seed troubleshooting and test scaffolding (AC3).
2. Create `docs/agent-maestro-log.md`, a lightweight template for recording each use. Fields: date, task, time saved (estimate), issues found, recommendation, validated by. It gives AC3 and AC4 evidence a place to live.
3. Create `docs/agent-maestro-learnings.md`, a running list of practices and prompts that worked, with owner and date (AC5).
4. Add a one-line "AI-assisted development" link in `README.md` pointing to `docs/agent-maestro.md`.
5. Verify that links resolve and that `pnpm lint` is unaffected. There is no code, so no new unit tests apply. The 100%-coverage rule covers only new or edited source files.

## Criteria mapping
| AC | Covered by |
|---|---|
| 1 Daily use | Step 1 guide and the step 2 log |
| 2 Validate before implementing | Step 1 checklist and the plan-approval gate |
| 3 Less manual work | Step 2 time-saved field and the step 1 task list |
| 4 Issues, recommendations, insights | Step 2 fields |
| 5 Share learnings | Step 3 and the step 4 README link |

## Risks and open questions
- Criteria 1, 3 and 5 are behavioural, so file existence only enables them. Someone has to keep using the log.
- Story and ADO details came from the developer's text, not a fetch.

## Not doing
Application code, workflows, hooks, dependency changes, or edits to the dirty files.
