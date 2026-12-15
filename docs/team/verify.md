# Checking and merging: the detail

Read this before the first pull request of a session. The short form is in `CLAUDE.md` §3; this is the full text,
kept as written.

**Integration locally runs on a Postgres of its own** (since 2026-10-16):
`run-integration-isolated.mjs` makes one for the run, migrates it with this
checkout's migrations, seeds it as CI does, and removes it — about 20 s extra.
The shared 55451 database let a branch at 0166 fail against a database another
branch had taken to 0167 (#364's first run): two tests failed that were not
defects. **CI never had this problem** (a fresh Postgres per job) — do not
"fix" CI for it.

Run all of it on **Node 22** — production (Railpack reads `.nvmrc`: #353 was
built on 22.23.3) and CI use it. This Mac's default `node` is 26:
`PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$PATH"` (installed 2026-10-23;
22.23.2 left this Mac on 2026-10-07, and a PATH to a missing folder falls
through silently). **The runners now refuse any other Node** — `npm run check`,
`npm run trust`, both integration runners and `pre-pilot` stop with
"NOT RUN … .nvmrc pins 22" (`tools/lib/pinned-node.mjs`). `build` and `start`
are not guarded: Railway runs those.
#129 passed locally on Node 26 with `Intl.DurationFormat` and failed on CI.

For anything touching sending, also `node tools/pre-pilot.mjs --scripted`
(12/12) with the same two DB vars, **before and after**. For anything touching
the analysis prompt or the model (`LLM_MODEL` / `LLM_BASE_URL`), also the live
check, before and after: `npm run build && railway run --service nomi -- node
tools/check-person-model.mjs` — a model that stops answering `wants_person`
hands EVERY analysed turn to a person (§5 rule 19). Never run it while
the integration suite runs (both start pg-boss workers on the same queues).

Against a shared database (`run-integration.mjs` with the two URLs), the runner
prunes earlier runs' tenants **and their queued pg-boss jobs** first (PR #49).
If integration goes flaky there, suspect leftover state before suspecting code
— or run it isolated.

**Phase 5's working rhythm** (the owner, 2026-10-22; the plan was `PHASE-5.md`, removed 2026-12-09):
- One branch per block: `phase5-A`, then `phase5-B`, `-C`, `-D`, `-S`.
- Commit after every finished item **and push the branch** (`git ls-remote` to confirm). A push triggers no CI (CI
  runs on pull requests and nightly) and means a session restart loses nothing.
- No PR and no merge per item. **One PR per block**, merged through `tools/gated-merge.sh` when the whole block is
  done.
- Tests are not skipped: each item passes its own tests locally before the next starts. The full four (above) run
  once at the end of each block, before its PR.
- Report to the owner once per block, not per item, unless something breaks or needs the owner's decision.

**PR flow:** branch from current `origin/main` → `gh pr create` →
`tools/gated-merge.sh N <head sha>` → poll
`railway deployment list --service nomi --json` until the merge commit is
`SUCCESS` → `curl https://app.nomidoes.com/health`. **While deploys are stalled
(production on #353), stop after the merge: no Railway check, and a merge is not
a deploy decision** (the owner, 2026-10-23; PROGRESS.md "Block E's review"). The
one deploy is decided once, and the pre-deploy checklist runs before it. Gate chained steps with
`&&`. Commits end with the Co-Authored-By line; PR bodies with the Claude Code
footer.

**Never merge on github.com; always through `tools/gated-merge.sh`** (the
owner, 2026-10-16). Since B, CI runs on pull requests and nightly on `main`,
not on every push to `main`; the script is what makes a PR's green run mean
the tree that lands. It refuses (exit 3, loudly) a PR not based on `main`'s
current head — rebase, push, gate the new head — and merges only on at least
two checks on that exact SHA, all completed and green. On GitHub Free a
private repo has no branch protection to require this; the script is the
requirement. A failed GitHub API call is never "no checks": it says so and
waits.

## Read next

- Back to the rules that bind every session: [`CLAUDE.md`](../../.claude/CLAUDE.md)
- Deploying after a merge: [`docs/operations/DEPLOYMENT.md`](../operations/DEPLOYMENT.md)
- Tools on the owner's Mac: [`mac.md`](mac.md)
