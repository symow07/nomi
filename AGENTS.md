# Nomi: guide for coding agents

Read `CLAUDE.md` first. It holds the owner's rules (security, asking first, never editing an applied migration, how
to verify and merge) and they bind every agent, whatever tool it runs in. This file is only the map.

## Where things live

| You are working on | Go to | Local guide |
|---|---|---|
| A page, a route, a style | `src/api/web/` | `src/api/web/CLAUDE.md` |
| A decision, a guard, a price, a sentence in five languages | `src/core/` | `src/core/CLAUDE.md` |
| A query or a table | `src/db/`, `migrations/` | `src/db/CLAUDE.md`, `migrations/CLAUDE.md` |
| What happens to one customer message | `src/pipeline/`, `src/outbound/` | `src/pipeline/CLAUDE.md` |
| WhatsApp, Instagram, Messenger, e-mail, Telegram, TikTok, web chat | `src/channels/` | `src/channels/CLAUDE.md` |
| Books (invoices, spending, reports, country packs) | `src/core/books/`, `src/db/books*.ts`, `src/api/web/books*.ts` | `src/books/CLAUDE.md` |
| A test | `tests/` | `tests/CLAUDE.md` |
| An operator or build tool | `tools/` | `tools/CLAUDE.md` |
| Why something is the way it is | `docs/` | `docs/README.md` |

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
