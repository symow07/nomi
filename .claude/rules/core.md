---
paths:
  - "src/core/**"
---

# src/core: the pure rules

Decisions, guards, prices, money, the words in five languages, Books arithmetic. Everything here is a function of its
arguments.

## The one rule

No I/O, no clock, no randomness, no `process.env`, no `console`, and no import from outside `src/core` except `zod`.
`node tools/check-boundaries.mjs` enforces it. Need the time or an id? Take it as an argument.

## Where things are

- `conversation/`: what a turn may do: the decision, autonomy, hand-off, the language gate, fixed sentences.
- `commerce/`, `catalogue/`: quotes, price tiers, options, product matching.
- `safety/`, `trust/`: claims policy, forbidden words, the guards a draft passes.
- `owner/`: what the owner reads: `i18n/messages.ts` (en, zh, ar, es, fr; same keys in each), `tokens.ts` (design
  tokens), formatting.
- `books/`: country packs (Morocco, United Kingdom, United States), statements, invoice wording, exports.
- `types/`: branded ids, `decimal.ts`, `money.ts`, `result.ts`.

## Conventions and traps

- Money is a decimal string type, never a JavaScript number.
- Adding a message key means adding it in all five languages; tests fail otherwise, and also on banned words and on
  gendered wording.
- Sentences sent to customers without approval are held word for word by tests (the disclosure, the hand-off line).
  Changing one is a product decision, not a refactor.
- Identifiers may keep export-trade names (buyer, MOQ). Text a person reads may not assume them (`CLAUDE.md` §0).

## Read next

- Up: the map of the code, [`AGENTS.md`](../../AGENTS.md); the rules for every session, [`CLAUDE.md`](../CLAUDE.md)
- Rules, The assistant: [`docs/team/rules/assistant.md`](../../docs/team/rules/assistant.md)
- Rules, Words and languages: [`docs/team/rules/words.md`](../../docs/team/rules/words.md)
- Rules, Sending: [`docs/team/rules/sending.md`](../../docs/team/rules/sending.md)
