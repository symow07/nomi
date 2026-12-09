# Architecture overview

One page on how Nomi fits together. `README.md` §2 has the invariants and the send gate in full; the decisions behind
them are in `docs/architecture/adr/`.

## The shape

Nomi is one TypeScript program (Node 22, Fastify, Postgres). The same build serves the owner's pages and runs the
background worker. There is no client framework: every page is HTML made on the server, with one small script.

```
customer message ─► src/api/ingress.ts ─► src/pipeline/turn.ts ─► src/core (decide, guard, price)
                                               │                        │
                                               │                        └─► src/retrieval (what the owner taught)
                                               ▼
                                  draft for the owner, or send alone
                                               │
                                               ▼
                              src/outbound (the queue, the one send gate) ─► src/channels (the provider)
```

## The layers

| Folder | What it is | What it may not do |
|---|---|---|
| `src/core/` | Pure rules: decisions, guards, prices, money, wording in five languages, Books arithmetic | No I/O, no clock, no randomness, no imports outside itself (`tools/check-boundaries.mjs`) |
| `src/db/` | Every query, through Kysely, inside `withTenantTx` | No query outside a tenant transaction |
| `src/pipeline/` | One customer turn from arrival to draft or send, and the watchers that run on a schedule | No second way to send (`commitTurn`) or to approve (`applyOwnerCommand`) |
| `src/outbound/` | The queue and the gate a message passes on its way out | No send that skips the gate |
| `src/channels/` | One adapter per place a customer writes from | No decision about whether to send |
| `src/llm/` | The model client (OpenAI format first, Anthropic as fallback), metering, embeddings | Never the source of a price or a claim |
| `src/api/web/` | The owner's pages: a shared kit in `app.ts`, fourteen `routes*.ts` files, one render file per page | No database call from a render function |
| `src/api/site/` | The public site at nomidoes.com | |
| `src/books/`, `src/core/books/` | Books: connectors on one side, the rules and country packs on the other | |
| `src/worker/`, `src/queue/` | pg-boss jobs in the same Postgres | |
| `src/security/` | Passwords, sealed credentials, one-time codes | |
| `src/trust/` | The scripted safety scenarios `npm run trust` runs | |

## Three ideas that explain most of the code

1. **One path for each dangerous thing.** One function decides a send, one applies an owner's approval, one gate
   stands before the provider. A new feature joins the path; it never builds a second one.
2. **Tenancy is the database's job.** The app's role cannot bypass row security, and every query runs inside
   `withTenantTx(db, businessId, …)`. The boot refuses to serve if either is not true.
3. **The schema only moves forward.** Migrations are numbered, additive and checksummed. An applied migration is
   never edited; a fix is a new migration. `REQUIRED_SCHEMA_VERSION` in `src/db/schemaVersion.ts` must match.

## Where the rest is written down

- The product's rules, one numbered entry each: `docs/team/rules.md` (indexed in `CLAUDE.md` §5).
- Design tokens and patterns: `docs/architecture/DESIGN-SYSTEM.md`, `docs/architecture/UI-PATTERNS.md`.
- Deploying, backups, going live: `docs/operations/`.
- What shipped and what waits: `docs/product/PROGRESS.md`, `docs/product/ROADMAP.md`.
