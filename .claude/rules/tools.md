---
paths:
  - "tools/**"
---

# tools

Scripts for checking the build, running the operator's jobs and looking after production. Plain Node (`.mjs`), shell
or Python; nothing here is imported by `src/`.

- **Checks run by `npm run check`**: `check-boundaries.mjs` (pure core), `check-reachable.mjs` (no orphan module, and
  the unused-export ceiling in `symbol-baseline.json`), `check-doc-links.mjs` (no dead document link),
  `check-agent-map.mjs` (the instruction files stay short, linked, and the rule index complete), `docs-index.mjs`
  (`docs/INDEX.md` lists every document; after adding or renaming one, run it with `--write`).
- **Looking**: `screenshots.mjs` (every page as pictures), `clip-scan.mjs` (every cut word, rule 170).
- **Tests**: `run-integration-isolated.mjs` (its own Postgres), `run-integration.mjs`, `integration-shards.mjs`,
  `pre-pilot.mjs`. **Load**: `load-test.mjs` (pages at once), `rush.mjs` (shops and customers, stand-in AI), `balancer.mjs`.
- **Schema**: `migrate.mjs`, `migrate-mark.mjs`. **Merging**: `gated-merge.sh`.
- **Backups**: `backup.sh`, `fetch-backup.sh`, `verify-restore.sh`.
- **Operator**: `operators.mjs` (who opens the console at /operator), `add-login.mjs`, `invitations.mjs`, `erase-buyer.mjs`, `erase-workspace.mjs`, `ops-flags.mjs`.
- **Live model checks**: `check-*-model.mjs`. They call a paid model; ask the owner first.

Rules: a tool that touches production is read-only unless its name says otherwise, connects through `lib/db.mjs`, and
takes its database password from the environment, never from a command argument. Anything that costs money, touches
production or sends data out needs the owner's yes first.

## Read next

- Up: the map of the code, [`AGENTS.md`](../../AGENTS.md); the rules for every session, [`CLAUDE.md`](../CLAUDE.md)
- Rules, Running it: [`docs/team/rules/operations.md`](../../docs/team/rules/operations.md)
- Rules, Workspaces and the operator: [`docs/team/rules/workspaces.md`](../../docs/team/rules/workspaces.md)
