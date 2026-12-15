# Where Nomi stands

One page, kept current. Written 2026-12-16, at the end of V1. It is a summary: the code and `git log` are the truth, and a line here
that disagrees with them is wrong. Change this page in the pull request that changes the state. Never let it grow
past one screen per section; a dated account belongs in its pull request.

## What is built

- **The assistant.** Answers a business's customers on WhatsApp, Instagram, Messenger, e-mail, web chat, Telegram
  staff groups and TikTok; drafts or sends under the owner's rules; hands over to a person; follows procedures;
  finds products and taught facts by meaning in every language. Writes as the seller, in plain text, and says it is
  the business's AI assistant when asked, with no name of its own (rules 149, 154). Keeps every reply and the owner's own in the answer bank, and says a good one
  again to the same question, also when every model is down (rule 153).
- **The owner's desk.** Today, Inbox and the conversation page, Customers, Products and orders, the calendar,
  Reports, Copilot, Settings, help written for each page. In en, zh, ar (right to left), es, fr.
- **Books.** Invoices and credit notes, spending, bank matching, reports, tax, year-end; country packs for Morocco,
  the United Kingdom and the United States.
- **Around it.** Sign-up and its guards, billing, the public site, backups with a restore drill, error reporting,
  the operator's tools, and the operator's console at `/operator` that shows every workspace and does what the
  tools do, behind a passkey or its own e-mailed code and a log of every look and action (rule 195).

## Numbers

| | |
|---|---|
| Schema | 288 (`REQUIRED_SCHEMA_VERSION`; next migration 0289) |
| Product rules | numbered to 198 ([`docs/team/rules.md`](../team/rules.md)) |
| Tests | about 11,600 unit, 53 safety scenarios, about 3,000 integration (CI, six shards) |
| Production | `app.nomidoes.com` on Railway; `main` deploys on merge |

## What waits on the owner

1. Opening sign-up to the public (off until the owner switches it on).
2. The price, and Stripe in live mode.
3. Meta's business verification and app review; the WhatsApp display name.
4. A lawyer's read of the privacy, retention and deletion wording.
5. Native readers for the Spanish, French, Arabic and Chinese sentences that gate sending alone.

## What is not proven yet

- The payment, shop, ad and channel connections have run against stand-ins and test modes, not yet against real
  live accounts.
- Phone alerts on real phones, and a timed set-up by people who have never seen Nomi.

## Read next

- The rules for working here: [`CLAUDE.md`](../../.claude/CLAUDE.md)
- Every document, one line each: [`docs/INDEX.md`](../INDEX.md)
- How it got here: every merged pull request is in [`prs.md`](../team/prs.md). The running logs of the build
  (progress, roadmap, phase 5, the jury fixes) were removed on 2026-12-09; [`docs/README.md`](../README.md) says
  where their last text is.
