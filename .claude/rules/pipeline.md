---
paths:
  - "src/pipeline/**"
  - "src/outbound/**"
---

# src/pipeline: one customer turn, and the watchers

`turn.ts` takes one inbound message from arrival to a draft or a send. The rest are steps of that turn (image, voice,
order lookup, first look) and jobs that watch on a schedule (allowance, approvals waiting, model health, deploys).

## The two functions everything goes through

- `commitTurn` in `turn.ts`: the one send decision.
- `applyOwnerCommand` in `approve.ts`: the one way an owner's approve, edit or skip is applied, under a row lock.

A feature that sends or approves joins these. It never builds a second path. `src/outbound/` then carries the
message through the one gate (activation, hand-off, pause, daily ceiling, the 24-hour window); every check fails
closed.

## Conventions

- Decisions are made by `src/core`; this folder wires them to the database, the model and the queue.
- The model writes words. It never supplies a price, a stock level or a claim; those come from records.
- An unreadable model answer or a failed turn becomes a silent hand-off to a person, never a guess.
- The day's allowance is checked before the model is called.

## Before and after changing anything here

- `npm run trust` (the safety scenarios) and `node tools/pre-pilot.mjs --scripted` for anything that touches sending.
- A change to the analysis prompt or the model needs the live check in `CLAUDE.md` §3, before and after. Never run it
  while the integration suite runs: both start workers on the same queues.

## Read next

- Up: the map of the code, [`AGENTS.md`](../../AGENTS.md); the rules for every session, [`CLAUDE.md`](../CLAUDE.md)
- Rules, Sending: [`docs/team/rules/sending.md`](../../docs/team/rules/sending.md)
- Rules, The assistant: [`docs/team/rules/assistant.md`](../../docs/team/rules/assistant.md)
- The channels a reply leaves by: [`.claude/rules/channels.md`](channels.md)
