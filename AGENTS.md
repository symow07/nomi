# Nomi: the map of the code

Read [`CLAUDE.md`](.claude/CLAUDE.md) first. Its rules bind every agent, whatever tool it runs in. This file is only the map:
find your row, then read its guide before you change anything there. (Claude Code is given the guide by itself.)

## Where things live

| You are working on | Go to | Guide |
|---|---|---|
| A page, a route, a style | `src/api/web/` | [`.claude/rules/web.md`](.claude/rules/web.md) |
| A decision, a guard, a price, a sentence in five languages | `src/core/` | [`.claude/rules/core.md`](.claude/rules/core.md) |
| A query or a table | `src/db/`, `migrations/` | [`.claude/rules/db.md`](.claude/rules/db.md), [`.claude/rules/migrations.md`](.claude/rules/migrations.md) |
| What happens to one customer message | `src/pipeline/`, `src/outbound/` | [`.claude/rules/pipeline.md`](.claude/rules/pipeline.md) |
| WhatsApp, Instagram, Messenger, e-mail, Telegram, TikTok, web chat | `src/channels/` | [`.claude/rules/channels.md`](.claude/rules/channels.md) |
| Books (invoices, spending, reports, country packs) | `src/core/books/`, `src/db/books*.ts`, `src/api/web/books*.ts` | [`.claude/rules/books.md`](.claude/rules/books.md) |
| A test | `tests/` | [`.claude/rules/tests.md`](.claude/rules/tests.md) |
| The website chat's Shopify theme embed | `integrations/shopify-theme/` | [`integrations/shopify-theme/README.md`](integrations/shopify-theme/README.md) |
| An operator or build tool | `tools/` | [`.claude/rules/tools.md`](.claude/rules/tools.md) |
| Why something is the way it is | `docs/` | [`docs/README.md`](docs/README.md) |

Two pages give the whole picture: `docs/architecture/OVERVIEW.md` (how the parts fit) and
`docs/architecture/CONVENTIONS.md` (how code here is written, and the traps).

## Before you open a pull request

```bash
env -u DATABASE_URL -u MIGRATE_DATABASE_URL npm run check   # types, boundaries, unit tests (Node 22 only)
npm run trust                                               # the safety scenarios
npm run build
```

Integration tests need Postgres: `node tools/run-integration-isolated.mjs` locally, or let CI run them on the pull
request. A failing test is fixed at its cause. It is never skipped, weakened or deleted to get green.

## Read next

- The product rules for the area you are changing: [`docs/team/rules.md`](docs/team/rules.md)
- How the parts fit: [`docs/architecture/OVERVIEW.md`](docs/architecture/OVERVIEW.md)
- How code here is written: [`docs/architecture/CONVENTIONS.md`](docs/architecture/CONVENTIONS.md)
- Checking and merging in full: [`docs/team/verify.md`](docs/team/verify.md)
