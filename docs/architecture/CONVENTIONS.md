# Conventions and traps

How code in this repository is written, and what has bitten before. The product rules (`docs/team/rules.md`) come first; this
page is the working detail.

## Code

- **Pure core.** Anything in `src/core/` takes its clock, ids and configuration as arguments. `npm run boundaries`
  fails on `Date.now()`, `new Date()` with no argument, `Math.random()`, `process.env`, `fetch` and `console` there.
- **Every query in a tenant transaction.** `withTenantTx(db, businessId, fn)`; never a bare query on the pool.
- **Money is exact.** Decimals from `src/core/types/decimal.ts` and `money.ts`, never floating point
  (`docs/architecture/A1-EXACT-MONEY.md`). One currency per workspace, no conversion.
- **A new route goes in its area's file**, `src/api/web/routes<Area>.ts`, not in `app.ts`. What several areas share
  lives in the kit `buildWebKit` returns.
- **A page is a render function** that takes data and a locale and returns HTML. Loading happens in the route.
- **Words come from the catalogue.** `src/core/owner/i18n/messages.ts`, the same keys in en, zh, ar, es and fr; tests
  fail on a missing key. Owner-facing copy never says "AI"; nobody is gendered; the assistant is called by the name
  its business chose.
- **Styles use tokens.** `src/core/owner/tokens.ts`; a raw colour or size fails a test. CSS comments and class names
  ship to the browser and are scanned for banned words.
- **Names in code may be old** (buyer, factory, pilot). Renaming code is not copy. Anything a person reads may not
  assume export trade.

## Numbers that must not collide

- **Migrations**: the next free number is one above the highest file in `migrations/`. Two branches that take the same
  number break each other, so say which number a branch holds before writing it.
- **Rules**: each product rule has a number, a line in `docs/team/rules.md` and its text in the area's file. Take the
  next free one and add both.
- After a migration, raise `REQUIRED_SCHEMA_VERSION` in `src/db/schemaVersion.ts`.

## Tests

- Many tests read source as text. For the routes, read `webAppSource()` from `tests/web-app-source.ts`, never
  `app.ts` alone.
- Tests pin exact markup. A visual fix that changes an element's attributes will fail tests that quote it; prefer CSS
  when the markup is pinned, and update the test when the markup truly changes.
- Dates: fixtures name their own "now". A test that depends on today's date will fail on some later day.
- `tools/symbol-baseline.json` is a ceiling on exports nothing uses. It may go down, not up, without a reason
  written in the file.
- `tools/check-doc-links.mjs` fails on a document link or a `docs/` path in code that leads nowhere.
- Never skip, weaken or delete a test to get green. Find the cause.

## Merging and deploying

- One bundle of related changes per pull request, so CI runs once per bundle.
- Merge only when every check is green on the exact head commit and the branch sits on `main`'s head
  (`tools/gated-merge.sh` does this on the owner's Mac).
- Railway deploys `main` on merge. Before merging a pull request that migrates, there must be a backup from the
  same hour (`docs/operations/BACKUP-RESTORE.md`). After it: `/health`, the schema version, the migrate mark
  (`docs/operations/DEPLOYMENT.md`).
- Visual changes wait for the owner's "looks good" before merging.

## Traps

- Node 22 only. The runners refuse any other version; a test passed on Node 26 once and failed on CI.
- Integration tests share state in a file and across pg-boss queues. Run them on a Postgres of their own
  (`tools/run-integration-isolated.mjs`), and never beside the live model check.
- Removing an unused import can orphan a whole module (`tools/check-reachable.mjs` will say so).
- A constant that looks unused may register something when it runs (an asset, a job). Check before deleting.
- The repository is public. No token, invite link, personal address or claim about a named vendor goes into it.
