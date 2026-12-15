---
paths:
  - "src/db/**"
---

# src/db: every query

Postgres through Kysely. One file per subject (`booksInvoices.ts`, `buyersList.ts`, `setup.ts`).

## Rules

- Every query runs inside `withTenantTx(db, businessId, fn)` (`client.ts`). Row security does the isolation; the app's
  role cannot bypass it, and the boot refuses to serve if it could.
- The app's role holds no `DELETE`. Things are archived or superseded. The erasure tools in `tools/` run as the
  operator.
- A schema change is a new file in `migrations/`, then `REQUIRED_SCHEMA_VERSION` in `schemaVersion.ts` goes up by the
  same number. See `.claude/rules/migrations.md`.
- Functions return plain typed rows; rendering and decisions happen elsewhere.

## Traps

- A new table needs row security and a tenant policy; the isolation tests in `tests/integration/` look for rows that
  cross workspaces.
- Ad-hoc production reads use `psql` inside `railway run`, read-only. A connection URL is never a command argument
  (`tests/parity/no-secret-in-argv.test.ts`).
- Integration tests share one database per run; a test that counts rows must count its own tenant's.

## Read next

- Up: the map of the code, [`AGENTS.md`](../../AGENTS.md); the rules for every session, [`CLAUDE.md`](../CLAUDE.md)
- Rules, Workspaces: [`docs/team/rules/workspaces.md`](../../docs/team/rules/workspaces.md)
- Rules, Running it: [`docs/team/rules/operations.md`](../../docs/team/rules/operations.md)
- Migrations: [`.claude/rules/migrations.md`](migrations.md)
