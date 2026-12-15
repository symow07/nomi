---
paths:
  - "migrations/**"
---

# migrations

Numbered SQL files applied in order by `tools/migrate.mjs`. `baseline.sql` is the first tables they start from; like an applied migration, it is never edited.

- **Never edit a file that has been applied.** Checksums catch it and the deploy stops. A fix is a new migration.
- Take the next free number, and say in your thread or pull request which number you hold: two branches with the
  same number break each other.
- Additive and forward-only: an older build must still run against the newer schema, which is what makes a rollback
  safe.
- Then raise `REQUIRED_SCHEMA_VERSION` in `src/db/schemaVersion.ts`.
- New tables need row security and a tenant policy, and grants for the app's role (no `DELETE`).
- Before a pull request that migrates is merged: a backup from the same hour (`docs/operations/BACKUP-RESTORE.md`).
  Railway deploys on merge.
- Comments in old migrations name documents at their old paths. Leave them; `docs/README.md` says where each went.

## Read next

- Up: the map of the code, [`AGENTS.md`](../../AGENTS.md); the rules for every session, [`CLAUDE.md`](../CLAUDE.md)
- Rules, Running it: [`docs/team/rules/operations.md`](../../docs/team/rules/operations.md)
- Queries and tables: [`.claude/rules/db.md`](db.md)
