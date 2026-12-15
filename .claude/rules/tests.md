---
paths:
  - "tests/**"
---

# tests

| Folder | What | Needs |
|---|---|---|
| `parity/` | Pages rendered to strings, source read as text, catalogues, styles | nothing |
| `pipeline/` | A turn with fake models and stores (`fakes.ts`) | nothing |
| `harness/` | The trust scenarios (`npm run trust`) | nothing |
| `integration/` | The real app on real Postgres | `DATABASE_URL`; skipped without it |
| `browser/` | Chromium checks | Playwright |

- `npm run check` runs the first three kinds. Integration runs on CI in six shards, or locally with
  `node tools/run-integration-isolated.mjs`. Node 22 only.
- Never skip, weaken or delete a test to get green. After a failure, re-run only what failed while fixing.
- To read the routes' source, use `webAppSource()` from `web-app-source.ts`.
- Fixtures carry their own "now". Do not let a test depend on today's date.
- Many tests quote markup and sentences exactly. That is deliberate: they hold a rule in `docs/team/rules.md`.
- Integration files share a database for the run. Create your own tenant, count your own rows, leave no queued jobs.
- A page that no route draws should be deleted with its tests, not kept alive by them (`tools/symbol-baseline.json`).

## Read next

- Up: the map of the code, [`AGENTS.md`](../../AGENTS.md); the rules for every session, [`CLAUDE.md`](../CLAUDE.md)
- Checking and merging: [`docs/team/verify.md`](../../docs/team/verify.md)
