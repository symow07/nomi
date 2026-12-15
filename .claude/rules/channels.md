---
paths:
  - "src/channels/**"
---

# src/channels: where customers write from

One folder per channel (`whatsapp`, `instagram`, `messenger`, `email`, `telegram`, `tiktok`, `web_chat`) and `meta/`
for what the Meta channels share. `contract.ts` is the shape every adapter meets.

- An adapter receives and sends. It does not decide whether to send: that is `src/outbound/` and its gate.
- **Connected is not activated.** Working credentials mean a message could leave; activation is the owner's decision
  (`activation.ts`). Every page shows the one answer.
- Webhooks are verified by signature in `src/api/ingress.ts` before anything is read.
- Credentials are sealed with `CREDENTIAL_KEY` (`src/security/credentials.ts`); never log one, never put one in a
  test fixture.
- Tests use fakes. A test file that does not pass its own Meta fetch gets a fake one, so nothing reaches Meta from CI.
- A provider's error text is information for the operator, not words for the owner; map it to a catalogue key.

## Read next

- Up: the map of the code, [`AGENTS.md`](../../AGENTS.md); the rules for every session, [`CLAUDE.md`](../CLAUDE.md)
- Rules, Channels and alerts: [`docs/team/rules/channels.md`](../../docs/team/rules/channels.md)
