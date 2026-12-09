# Ops Runbook (M8)

## Monitoring (wire at deploy — thresholds fixed here)
| Signal | Source | Alert when |
|---|---|---|
| Webhook ack latency | ingress logs | p95 > 3s (contract: <5s) |
| Outbound dead letters | `outbound_messages.dead_lettered_at` | any new row |
| pg-boss dead-letter queues | `*.dead` | any new job |
| LLM failure streak | worker logs | ≥3 consecutive (degradation engaged) |
| Channel degraded | `channels.status` | any tenant in needs_attention/degraded > 10 min |
| Budget throttles | `tenant_budgets` | any tenant at pause |
| Cost per conversation | `usage_ledger` × `computeCosts` | > $0.15 |
| Activation funnel | `onboarding_state` | signup without done after 24h |

Alert channel: Telegram (existing `notify.team` queue). Status page: static
page updated by hand at first — honesty over automation.

## Backup / restore drill (run once per hosting provider, record here)
Database is provider-independent PostgreSQL (ADR-0007);
moving between hosts is a dump and a restore: `docs/operations/BACKUP-RESTORE.md`.
1. Confirm the host's automated backup schedule and whether PITR exists —
   do NOT claim either until seen in the provider console (Railway: daily
   backups on volumes; PITR varies by plan).
2. Manual logical backup any time: `pg_dump "$URL" -Fc -f backup.dump`
   (cron this daily to off-host storage regardless of provider promises).
3. Restore to a FRESH database (never in place):
   `pg_restore -d "$NEW_URL" --no-owner backup.dump`
4. Against the restored copy: `DATABASE_URL=... npm run check` (full suite green, 0 skips — 529 as of 2026-07-28)
   + the retrieve_products ZX-100 check; compare row counts.
5. Time it. Target < 30 min. Record: date, duration, row counts, issues.
- [ ] DRILL PERFORMED: ____ (date, duration, provider, by)

## Reliability sweep — network call inventory (all covered)
| Call site | Retry story |
|---|---|
| Provider send (`whatsapp/client`) | 429/5xx/network retryable → worker backoff (2s→4min, 6 attempts) → dead-letter |
| Media download (`whatsapp/media`) | same classification; 4xx = ask buyer to resend |
| Webhook ingress | provider retries ≤7 days; wamid dedup makes replays no-ops |
| LLM calls (`llm/anthropic`) | SDK retries → the turn throws → pg-boss retry ×5 with backoff → dead-letter → owner alert. **No degradation ladder is wired** — see INCIDENT-PLAYBOOK §1 |
| DB | pg pool reconnect; jobs are transactional; ingress 5xx → provider retry |
| Owner notifications | pg-boss `notify.team` retries ×5 → dead-letter |

Offline/poor-connection queueing on the owner side is **not built**. There is no
PWA: the owner surface is server-rendered HTML, so a tap made with no connection
is lost, not queued and replayed. Treat it as an open gap, not a solved one.

## Performance budgets (`core/ops/perf.ts` — enforced by tests, not on device)
`perf.ts` is a constants table read only by `tests/parity/m8-ops.test.ts`, which
measures the two compute budgets in CI: **quote compute < 50ms** (pure
SQL+arithmetic — no LLM in the loop, which is why "instant" is honest) and
render < 16ms. Nothing enforces **approval card open < 1000ms**: that is an
on-device budget and there is no device build. `PERF_BUDGETS.rendererMs` now
measures nothing at all — the renderer it was pointed at (`core/owner/digest.ts`)
was deleted in M34.8 and the live pages are HTML with no line budget.

## Message batching — OPERATOR-ONLY, and deliberately not a setting (G19)

A buyer who types three lines in ten seconds is one message, not three. The wait
before her employee answers is per tenant, in `businesses`:

| Column | Default | What it is |
|---|---|---|
| `batch_debounce_ms` | 6 000 | quiet time after the LAST line before the turn runs |
| `batch_max_window_ms` | 20 000 | hard ceiling from the FIRST line — a monologue still gets an answer |
| `batch_max_fragments` | 8 | fragment ceiling — burst protection |

Defaults live in `core/conversation/batching.ts` (`DEFAULT_BATCH_CONFIG`); a
column that is null or ≤ 0 falls back to its default (`db/fragments.ts`).

**They are not on any owner screen, on purpose.** Every number the owner sets in
this product is a commercial rule she can state in her own words — a floor, a
discount she will allow, terms, a closure. "How many seconds to wait before
replying" is not that: it is a tuning knob whose right value depends on the
provider's delivery jitter and on nothing she knows about her buyers. Putting it
in Settings would mean asking her to make an engineering decision and then
living with her answer when a buyer waits twenty seconds for a price.

Change it by hand when a tenant needs it (a fast-typing market, a demo):

```sql
update businesses set batch_debounce_ms = 3000, batch_max_window_ms = 10000 where id = '<tenant>';
```

Lowering it makes her quicker and more likely to answer half a question;
raising it makes her more patient and slower. `tools/pre-pilot.mjs` sets 500 ms
on its own throwaway tenant for exactly this reason — a rehearsal should not
wait six seconds twelve times.

## Archive, never erase — and the one exception (G20)

The runtime role (`nomi_app`) holds **no DELETE and no TRUNCATE** on any table
in `public`. That is not a convention the code follows; it is a grant the role
does not have, so a stray `delete from` fails at the database rather than
succeeding quietly. A product she stops selling is `is_active = false`; a
forbidden term she removes keeps its history; a conversation that ends is
closed.

**The exception is the `pgboss` schema**, and it is not ours: pg-boss deletes
completed jobs as part of how a queue works, and those tables hold no business
fact — a deleted job is a job that ran, and what it did is in the rows it
wrote. `tests/integration/grants.test.ts` pins both halves, so a DELETE grant
outside that schema fails the suite and has to argue its case.

